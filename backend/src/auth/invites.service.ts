import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import * as crypto from 'crypto';
import { UserInvite } from './entities/user-invite.entity';
import { SiteMemberRole } from '../site-members/enums/site-member.enum';
import { EmailService } from './email.service';

export type CreateSiteInviteInput = {
  email: string;
  siteId: string;
  role: SiteMemberRole;
  invitedByUserId: string;
};

@Injectable()
export class InvitesService {
  private readonly resendCooldownMs = 60_000;

  constructor(
    @InjectRepository(UserInvite)
    private readonly inviteRepository: Repository<UserInvite>,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async createSiteInvite(
    input: CreateSiteInviteInput,
  ): Promise<{ invite: UserInvite; token: string }> {
    const pending = await this.findPendingByEmailAndSite(
      input.email,
      input.siteId,
    );
    if (pending) {
      if (pending.expiresAt.getTime() > Date.now()) {
        throw new ConflictException(
          'A pending invite already exists for this email. Use resend instead.',
        );
      }
      pending.revokedAt = new Date();
      await this.inviteRepository.save(pending);
    }

    const { token, tokenHash, expiresAt } = this.generateTokenPayload();
    const now = new Date();

    const invite = await this.inviteRepository.save(
      this.inviteRepository.create({
        email: input.email.toLowerCase(),
        siteId: input.siteId,
        role: input.role,
        invitedByUserId: input.invitedByUserId,
        tokenHash,
        expiresAt,
        lastSentAt: now,
      }),
    );

    const inviteWithSite = await this.inviteRepository.findOneOrFail({
      where: { id: invite.id },
      relations: ['site'],
    });

    return { invite: inviteWithSite, token };
  }
  async sendInviteEmail(
    invite: UserInvite,
    token: string,
    isExistingUser: boolean,
  ): Promise<void> {
    const baseUrl =
      this.configService.get<string>('DASHBOARD_URL') ||
      'http://localhost:5173';

    const url = `${baseUrl}/accept-invite?token=${encodeURIComponent(token)}`;

    const template = isExistingUser
      ? 'existing-user-invite'
      : 'new-user-invite';

    await this.emailService.send({
      to: invite.email,
      subject: `You've been invited to join ${invite.site.name}`,
      template,
      data: {
        email: invite.email,
        siteName: invite.site.name,
        role: invite.role,
        url,
        expiresAt: invite.expiresAt,
      },
    });
  }
  async resendInvite(
    inviteId: string,
    siteId: string,
  ): Promise<{ invite: UserInvite; token: string }> {
    const invite = await this.findPendingInviteById(inviteId, siteId);

    if (Date.now() - invite.lastSentAt.getTime() < this.resendCooldownMs) {
      throw new BadRequestException('Please wait before resending the invite');
    }

    const { token, tokenHash, expiresAt } = this.generateTokenPayload();
    invite.tokenHash = tokenHash;
    invite.expiresAt = expiresAt;
    invite.lastSentAt = new Date();

    const saved = await this.inviteRepository.save(invite);

    return { invite: saved, token };
  }

  async revokeInvite(inviteId: string, siteId: string): Promise<void> {
    const invite = await this.findPendingInviteById(inviteId, siteId);
    invite.revokedAt = new Date();
    await this.inviteRepository.save(invite);
  }

  async findValidByToken(token: string): Promise<UserInvite> {
    const invite = await this.inviteRepository.findOne({
      where: {
        tokenHash: this.hashToken(token),
        revokedAt: IsNull(),
        acceptedAt: IsNull(),
      },
      relations: ['site'],
    });

    if (!invite) {
      throw new NotFoundException('Invite not found or already used');
    }

    if (invite.expiresAt.getTime() <= Date.now()) {
      throw new BadRequestException('Invite has expired');
    }

    return invite;
  }

  async findPendingByEmailAndSite(
    email: string,
    siteId: string,
  ): Promise<UserInvite | null> {
    return this.inviteRepository.findOne({
      where: {
        email: email.toLowerCase(),
        siteId,
        acceptedAt: IsNull(),
        revokedAt: IsNull(),
      },
    });
  }

  async listPendingForSite(siteId: string): Promise<UserInvite[]> {
    const invites = await this.inviteRepository.find({
      where: { siteId, acceptedAt: IsNull(), revokedAt: IsNull() },
      order: { createdAt: 'ASC' },
    });
    return invites.filter((invite) => invite.expiresAt.getTime() > Date.now());
  }

  async markAccepted(inviteId: string, manager?: EntityManager): Promise<void> {
    const repo = manager
      ? manager.getRepository(UserInvite)
      : this.inviteRepository;
    await repo.update(inviteId, { acceptedAt: new Date() });
  }

  private async findPendingInviteById(
    inviteId: string,
    siteId: string,
  ): Promise<UserInvite> {
    const invite = await this.inviteRepository.findOne({
      where: {
        id: inviteId,
        siteId,
        acceptedAt: IsNull(),
        revokedAt: IsNull(),
      },

      relations: ['site'],
    });

    if (!invite) {
      throw new NotFoundException('Pending invite not found');
    }

    return invite;
  }

  private generateTokenPayload(): {
    token: string;
    tokenHash: string;
    expiresAt: Date;
  } {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(
      Date.now() +
        this.configService.get<number>('INVITE_EXPIRES_IN_DAYS', 7) *
          24 *
          60 *
          60 *
          1000,
    );

    return { token, tokenHash: this.hashToken(token), expiresAt };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private logInviteLink(token: string, email: string): void {
    const baseUrl =
      this.configService.get<string>('DASHBOARD_URL') ||
      'http://localhost:5173';
    console.log(`[invite] ${email} -> ${baseUrl}/accept-invite?token=${token}`);
  }
}
