import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { Site } from './entities/site.entity';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import * as crypto from 'crypto';
import { AuthorizationService } from '../authorization/authorization.service';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { SiteMemberRole } from '../site-members/enums/site-member.enum';
import { Visitor } from '../visitors/entities/visitors.entity';
import { UserInvite } from 'src/auth/entities/user-invite.entity';
import { VisitorSession } from 'src/visitor-sessions/entities/visitor-session.entity';
import { ConversationsService } from 'src/conversations/conversations.service';
import { SiteNames, UserSite } from './types';

export type CreateSiteInput = {
  name: string;
  domain: string;
  ownerId: string;
  color?: string;
};

@Injectable()
export class SitesService {
  constructor(
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(SiteConfig)
    private readonly siteConfigRepository: Repository<SiteConfig>,
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
    private readonly conversationsService: ConversationsService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private generateSiteKey(): string {
    return crypto.randomBytes(4).toString('hex');
  }

  private generateApiKey(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  async createInTransaction(
    manager: EntityManager,
    input: CreateSiteInput,
  ): Promise<Site> {
    const site = manager.create(Site, {
      name: input.name,
      domain: input.domain,
      ownerId: input.ownerId,
      siteKey: this.generateSiteKey(),
      apiKey: this.generateApiKey(),
    });
    const saved = await manager.save(site);

    const config = manager.create(SiteConfig, {
      siteId: saved.id,
      color: input.color || '#4F46E5',
    });
    await manager.save(config);

    const member = manager.create(SiteMember, {
      userId: input.ownerId,
      siteId: saved.id,
      role: SiteMemberRole.ADMIN,
    });
    await manager.save(member);

    return saved;
  }

  async create(dto: CreateSiteDto, ownerId: string): Promise<Site> {
    return this.siteRepository.manager.transaction(async (manager) => {
      const site = await this.createInTransaction(manager, {
        name: dto.name,
        domain: dto.domain,
        color: dto.color,
        ownerId,
      });

      return site;
    });
  }

  async findAllForUser(userId: string): Promise<UserSite[]> {
    const memberships = await this.siteMemberRepository.find({
      where: {
        userId,
        deletedAt: IsNull(),
      },
      relations: {
        site: {
          config: true,
        },
      },
      select: {
        role: true,
        site: {
          id: true,
          name: true,
          domain: true,
          config: {
            id: true,
            color: true,
          },
        },
      },
      order: {
        updatedAt: 'DESC',
      },
    });

    return memberships.map((membership) => ({
      id: membership.site.id,
      name: membership.site.name,
      domain: membership.site.domain,
      color: membership.site.config.color,
      role: membership.role,
    }));
  }
  async siteNamesForUser(userId: string): Promise<SiteNames[]> {
    const memberships = await this.siteMemberRepository.find({
      where: {
        userId,
        deletedAt: IsNull(),
      },
      relations: {
        site: true,
      },
      select: {
        site: {
          id: true,
          name: true,
        },
      },
      order: {
        updatedAt: 'DESC',
      },
    });

    return memberships.map((membership) => ({
      id: membership.site.id,
      name: membership.site.name,
    }));
  }

  async findOne(id: string, userId: string): Promise<Site> {
    await this.authorizationService.assertCanAccessSite(userId, id);
    const site = await this.siteRepository.findOne({
      where: { id },
      relations: ['config'],
    });
    if (!site) {
      throw new NotFoundException(`Site with id ${id} not found`);
    }
    return site;
  }

  async findBySiteKey(siteKey: string): Promise<{
    id: string;
    name: string;
    siteKey: string;
    config: SiteConfig;
  }> {
    const site = await this.siteRepository.findOne({
      where: { siteKey },
      relations: ['config'],
    });
    if (!site) {
      throw new NotFoundException(`Site with siteKey ${siteKey} not found`);
    }
    return {
      id: site.id,
      name: site.name,
      siteKey: site.siteKey,
      config: site.config,
    };
  }

  async regenerateApiKey(id: string, userId: string): Promise<Site> {
    const { site } =
      await this.authorizationService.assertCanManageSiteSettings(userId, id);

    site.apiKey = this.generateApiKey();
    return this.siteRepository.save(site);
  }

  async update(id: string, dto: UpdateSiteDto, userId: string): Promise<Site> {
    const { site } =
      await this.authorizationService.assertCanManageSiteSettings(userId, id);
    if (dto.name !== undefined) site.name = dto.name;
    if (dto.domain !== undefined) site.domain = dto.domain;
    return this.siteRepository.save(site);
  }

  async transferOwnership(
    siteId: string,
    newOwnerId: string,
    actorUserId: string,
  ): Promise<Site> {
    const site = await this.siteRepository.findOne({
      where: { id: siteId, deletedAt: IsNull() },
    });
    if (!site) {
      throw new NotFoundException('Site not found');
    }
    if (site.ownerId !== actorUserId) {
      throw new ForbiddenException(
        'Only the current owner can transfer ownership',
      );
    }

    await this.authorizationService.assertCanAccessSite(newOwnerId, siteId);
    site.ownerId = newOwnerId;
    return this.siteRepository.save(site);
  }

  async removeWithCascade(id: string, userId: string): Promise<void> {
    const access = await this.authorizationService.assertCanAccessSite(
      userId,
      id,
    );
    if (!access.isOwner) {
      throw new ForbiddenException('Only the site owner can delete the site');
    }

    await this.siteRepository.manager.transaction(async (manager) => {
      await this.conversationsService.removeAllForSite(id, manager);

      await manager
        .createQueryBuilder()
        .delete()
        .from(VisitorSession)
        .where(
          `visitor_id IN (
      SELECT id
      FROM visitors
      WHERE site_id = :siteId AND deleted_at IS NULL
    )`,
          { siteId: id },
        )
        .execute();
      await manager
        .createQueryBuilder()
        .softDelete()
        .from(Visitor)
        .where('site_id = :siteId AND deleted_at IS NULL', { siteId: id })
        .execute();
      await manager
        .createQueryBuilder()
        .softDelete()
        .from(SiteMember)
        .where('site_id = :siteId AND deleted_at IS NULL', { siteId: id })
        .execute();

      await manager
        .createQueryBuilder()
        .update(UserInvite)
        .set({
          revokedAt: () => 'CURRENT_TIMESTAMP',
        })
        .where('site_id = :siteId', { siteId: id })
        .andWhere('accepted_at IS NULL')
        .andWhere('revoked_at IS NULL')
        .execute();

      await manager.softRemove(access.site);
    });
  }
}
