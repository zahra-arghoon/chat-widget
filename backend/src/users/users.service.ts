import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In, ILike } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './entities/user.entity';
import { UpdateUserDto } from './dto/update-user.dto';
import { SitesService } from '../sites/sites.service';
import { Site } from '../sites/entities/site.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { RegisterSiteOwnerDto } from './dto/register-site-owner.dto';
import { Conversation } from 'src/conversations/entities/conversation.entity';
import { ConversationStatus } from 'src/conversations/enums/conversation.enum';
import { AuthService } from '../auth/user-auth.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Site)
    private readonly sitesRepository: Repository<Site>,
    @InjectRepository(SiteMember)
    private readonly siteMembersRepository: Repository<SiteMember>,
    @InjectRepository(SiteConfig)
    private readonly siteConfigRepository: Repository<SiteConfig>,
    private readonly sitesService: SitesService,
    private readonly authService: AuthService,
  ) {}

  async registerSiteOwner(dto: RegisterSiteOwnerDto) {
    const email = dto.email.toLowerCase();
    const registration = await this.usersRepository.manager.transaction(
      async (manager) => {
        const existing = await manager.findOne(User, {
          where: { email: ILike(email), deletedAt: IsNull() },
        });
        if (existing) {
          throw new ConflictException('Email already exists');
        }

        const savedUser = await manager.save(
          manager.create(User, {
            email,
            name: dto.name,
            password: await bcrypt.hash(dto.password, 10),
          }),
        );
        //TO CHECK:should i keep these like this
        const hasSiteDetails =
          dto.siteName !== undefined ||
          dto.domain !== undefined ||
          dto.color !== undefined;
        if (hasSiteDetails && (!dto.siteName || !dto.domain)) {
          throw new BadRequestException(
            'siteName and domain must be provided together',
          );
        }

        const site = hasSiteDetails
          ? await this.sitesService.createInTransaction(manager, {
              name: dto.siteName!,
              domain: dto.domain!,
              color: dto.color!,
              ownerId: savedUser.id,
            })
          : null;

        savedUser.lastLogin = new Date();
        await manager.save(savedUser);

        return { user: savedUser, site };
      },
    );

    const auth = await this.authService.issueAuthResponse(registration.user);
    return {
      ...auth,
      site: registration.site
        ? {
            id: registration.site.id,
            siteKey: registration.site.siteKey,
            apiKey: registration.site.apiKey,
            name: registration.site.name,
          }
        : null,
    };
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      select: [
        'id',
        'email',
        'name',
        'phone',
        'avatar',
        'lastLogin',
        'createdAt',
      ],
      relations: {
        siteMembers: {
          site: true,
        },
      },
    });

    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    return user;
  }
  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.usersRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User with id ${id} not found`);
    }

    const { password, email, ...rest } = updateUserDto;
    Object.assign(user, rest);

    if (password) {
      user.password = await bcrypt.hash(password, 10);
    }
    const normalizedEmail = email?.toLowerCase();
    if (normalizedEmail && normalizedEmail !== user.email) {
      const existing = await this.usersRepository.findOne({
        where: { email: ILike(normalizedEmail), deletedAt: IsNull() },
      });
      if (existing && existing.id !== user.id) {
        throw new ConflictException('Email already in use');
      }
      user.email = normalizedEmail;
    }
    return this.usersRepository.save(user);
  }

  async deleteAccount(userId: string): Promise<void> {
    await this.usersRepository.manager.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const siteRepo = manager.getRepository(Site);
      const siteMemberRepo = manager.getRepository(SiteMember);
      const conversationRepo = manager.getRepository(Conversation);

      const user = await userRepo.findOne({
        where: {
          id: userId,
          deletedAt: IsNull(),
        },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      const ownedSiteCount = await siteRepo.count({
        where: {
          ownerId: userId,
          deletedAt: IsNull(),
        },
      });

      if (ownedSiteCount > 0) {
        throw new ConflictException(
          'Transfer or delete all sites you own before deleting your account.',
        );
      }
      const activeAssignedCount = await conversationRepo.count({
        where: {
          assignedOperatorId: userId,
          status: ConversationStatus.OPEN,
          deletedAt: IsNull(),
        },
      });

      if (activeAssignedCount > 0) {
        throw new ConflictException(
          `You have ${activeAssignedCount} active conversation(s) assigned to you. Reassign them before deleting your account.`,
        );
      }

      await siteMemberRepo.softDelete({
        userId,
      });

      await userRepo.softDelete(userId);
    });
  }
}
