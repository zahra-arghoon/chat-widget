import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, ILike, IsNull, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { User } from '../users/entities/user.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { UserInvite } from './entities/user-invite.entity';
import { LoginDto } from './dto/login.dto';
import { CompleteInviteDto } from './dto/complete-invite.dto';
import { InvitesService } from './invites.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { EmailService } from './email.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RefreshSession } from './entities/refresh-session.entity';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
    @InjectRepository(PasswordResetToken)
    private readonly passwordResetRepository: Repository<PasswordResetToken>,
    @InjectRepository(RefreshSession)
    private readonly refreshSessionRepository: Repository<RefreshSession>,
    private readonly jwtService: JwtService,
    private readonly invitesService: InvitesService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async completeInvite(dto: CompleteInviteDto) {
    const invite = await this.invitesService.findValidByToken(dto.token);

    const existingUser = await this.userRepository.findOne({
      where: { email: ILike(invite.email), deletedAt: IsNull() },
    });

    if (existingUser) {
      throw new BadRequestException(
        'An account with this email already exists. Log in and accept the invite.',
      );
    }

    const user = await this.userRepository.manager.transaction(
      async (manager) => {
        const user = await manager.save(
          manager.create(User, {
            email: invite.email,
            name: dto.name,
            password: await bcrypt.hash(dto.password, 10),
          }),
        );

        await this.ensureSiteMember(manager, user.id, invite);
        await this.invitesService.markAccepted(invite.id, manager);

        user.lastLogin = new Date();
        await manager.save(user);

        return user;
      },
    );
    return this.issueAuthResponse(user);
  }

  async acceptInvite(user: User, token: string) {
    const invite = await this.invitesService.findValidByToken(token);

    if (invite.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Invite email does not match your account');
    }

    return this.userRepository.manager.transaction(async (manager) => {
      await this.ensureSiteMember(manager, user.id, invite);
      await this.invitesService.markAccepted(invite.id, manager);

      return {
        message: 'Invite accepted',
        siteId: invite.siteId,
        siteName: invite.site?.name,
        role: invite.role,
      };
    });
  }

  async validateInvite(token: string) {
    const invite = await this.invitesService.findValidByToken(token);
    const existingUser = await this.userRepository.findOne({
      where: { email: ILike(invite.email), deletedAt: IsNull() },
    });

    return {
      email: invite.email,
      siteName: invite.site.name,
      role: invite.role,
      requiresLogin: !!existingUser,
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.validateUser(loginDto.email, loginDto.password);
    user.lastLogin = new Date();
    await this.userRepository.save(user);
    return this.issueAuthResponse(user);
  }

  async refresh(dto: RefreshTokenDto) {
    const session = await this.refreshSessionRepository.findOne({
      where: {
        tokenHash: this.hashToken(dto.refreshToken),
        revokedAt: IsNull(),
      },
    });
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token is invalid or expired');
    }

    const user = await this.refreshSessionRepository.manager.transaction(
      async (manager) => {
        const revoked = await manager
          .createQueryBuilder()
          .update(RefreshSession)
          .set({ revokedAt: new Date() })
          .where('id = :id', { id: session.id })
          .andWhere('revoked_at IS NULL')
          .execute();
        if (revoked.affected !== 1) {
          throw new UnauthorizedException(
            'Refresh token is invalid or expired',
          );
        }
        const activeUser = await manager.findOne(User, {
          where: { id: session.userId, deletedAt: IsNull() },
        });
        if (!activeUser) {
          throw new UnauthorizedException(
            'Refresh token is invalid or expired',
          );
        }
        return activeUser;
      },
    );

    return this.issueAuthResponse(user);
  }

  async logout(dto: LogoutDto) {
    await this.refreshSessionRepository
      .createQueryBuilder()
      .update(RefreshSession)
      .set({ revokedAt: new Date() })
      .where('token_hash = :tokenHash', {
        tokenHash: this.hashToken(dto.refreshToken),
      })
      .andWhere('revoked_at IS NULL')
      .execute();
    return { message: 'Logged out successfully.' };
  }

  async changePassword(user: User, dto: ChangePasswordDto) {
    if (
      !user.password ||
      !(await bcrypt.compare(dto.currentPassword, user.password))
    ) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.password = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepository.save(user);
    await this.revokeAllRefreshSessions(user.id);
    return { message: 'Password changed successfully.' };
  }

  async requestPasswordReset(dto: ForgotPasswordDto) {
    const user = await this.userRepository.findOne({
      where: { email: ILike(dto.email.trim()), deletedAt: IsNull() },
    });

    // Always return the same response so this endpoint cannot reveal accounts.
    if (!user) {
      return {
        message: 'If an account exists, a password reset link has been sent.',
      };
    }

    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(
      Date.now() +
        this.configService.get<number>(
          'PASSWORD_RESET_EXPIRES_IN_MINUTES',
          30,
        ) *
          60 *
          1000,
    );

    await this.passwordResetRepository.manager.transaction(async (manager) => {
      await manager
        .createQueryBuilder()
        .update(PasswordResetToken)
        .set({ usedAt: new Date() })
        .where('user_id = :userId', { userId: user.id })
        .andWhere('used_at IS NULL')
        .execute();
      await manager.save(
        manager.create(PasswordResetToken, {
          userId: user.id,
          tokenHash,
          expiresAt,
        }),
      );
    });

    const baseUrl =
      this.configService.get<string>('DASHBOARD_URL') ||
      'http://localhost:5173';
    await this.emailService.send({
      to: user.email,
      subject: 'Reset your Goftino password',
      template: 'password-reset',
      data: {
        email: user.email,
        url: `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`,
        expiresAt,
      },
    });

    return {
      message: 'If an account exists, a password reset link has been sent.',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const resetToken = await this.passwordResetRepository.findOne({
      where: { tokenHash: this.hashToken(dto.token), usedAt: IsNull() },
    });
    if (!resetToken || resetToken.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'Password reset token is invalid or expired',
      );
    }

    await this.passwordResetRepository.manager.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id: resetToken.userId, deletedAt: IsNull() },
      });
      if (!user) {
        throw new BadRequestException(
          'Password reset token is invalid or expired',
        );
      }
      user.password = await bcrypt.hash(dto.newPassword, 10);
      await manager.save(user);
      await manager
        .createQueryBuilder()
        .update(RefreshSession)
        .set({ revokedAt: new Date() })
        .where('user_id = :userId', { userId: user.id })
        .andWhere('revoked_at IS NULL')
        .execute();
      resetToken.usedAt = new Date();
      await manager.save(resetToken);
    });

    return { message: 'Password has been reset successfully.' };
  }

  async validateUser(email: string, password: string): Promise<User> {
    const normalizedEmail = email.toLowerCase();
    const user = await this.userRepository.findOne({
      where: { email: ILike(normalizedEmail), deletedAt: IsNull() },
    });
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return user;
  }

  private async ensureSiteMember(
    manager: EntityManager,
    userId: string,
    invite: UserInvite,
  ): Promise<SiteMember> {
    //if you ever intended to use this for anything other than invites,
    //you should check if the site exists.for the invite flow the validInvite is responsible for it.
    const existing = await manager.findOne(SiteMember, {
      where: { userId, siteId: invite.siteId },
      withDeleted: true,
    });

    if (existing && !existing.deletedAt) {
      throw new ConflictException('User is already a member of this site');
    }
    //the user and site are active but the membership was removed,
    //so we are safe to restore it.
    if (existing?.deletedAt) {
      existing.deletedAt = null;
      existing.role = invite.role;
      return manager.save(existing);
    }

    return manager.save(
      manager.create(SiteMember, {
        userId,
        siteId: invite.siteId,
        role: invite.role,
      }),
    );
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private async revokeAllRefreshSessions(userId: string): Promise<void> {
    await this.refreshSessionRepository
      .createQueryBuilder()
      .update(RefreshSession)
      .set({ revokedAt: new Date() })
      .where('user_id = :userId', { userId })
      .andWhere('revoked_at IS NULL')
      .execute();
  }

  async issueAuthResponse(user: User) {
    const payload = { sub: user.id, email: user.email };
    const refreshToken = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(
      Date.now() +
        this.configService.get<number>('REFRESH_TOKEN_EXPIRES_IN_DAYS', 30) *
          24 *
          60 *
          60 *
          1000,
    );
    await this.refreshSessionRepository.save(
      this.refreshSessionRepository.create({
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt,
      }),
    );
    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }
}
