import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Site } from '../sites/entities/site.entity';
import { SiteMemberRole } from '../site-members/enums/site-member.enum';
import { Conversation } from '../conversations/entities/conversation.entity';
import { ConversationParticipant } from '../conversation-participants/entities/conversation-participants.entity';
import { ConversationParticipantRoles } from '../conversation-participants/enums/conversation-participant.enum';

export type SiteAccess = {
  site: Site;
  isOwner: boolean;
  role: SiteMemberRole | null;
};
@Injectable()
export class AuthorizationService {
  constructor(
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(ConversationParticipant)
    private readonly participantRepository: Repository<ConversationParticipant>,
  ) {}

  async getSiteAccess(userId: string, siteId: string): Promise<SiteAccess> {
    const site = await this.siteRepository
      .createQueryBuilder('site')
      .leftJoinAndSelect(
        'site.members',
        'membership',
        'membership.user_id = :userId AND membership.deleted_at IS NULL',
        { userId },
      )
      .where('site.id = :siteId', { siteId })
      .andWhere('site.deleted_at IS NULL')
      .getOne();
    if (!site) {
      throw new NotFoundException('Site not found');
    }

    return {
      site,
      isOwner: site.ownerId === userId,
      role:
        site.ownerId === userId
          ? SiteMemberRole.ADMIN
          : (site.members[0]?.role ?? null),
    };
  }

  async assertCanAccessSite(
    userId: string,
    siteId: string,
  ): Promise<SiteAccess> {
    const access = await this.getSiteAccess(userId, siteId);
    if (!access.role) {
      throw new ForbiddenException('No access to this site');
    }
    return access;
  }

  async assertCanManageMembers(
    userId: string,
    siteId: string,
  ): Promise<SiteAccess> {
    const access = await this.assertCanAccessSite(userId, siteId);

    this.assertCanManageAccess(access);
    return access;
  }

  async assertCanManageSiteSettings(
    userId: string,
    siteId: string,
  ): Promise<SiteAccess> {
    return this.assertCanManageMembers(userId, siteId);
  }

  async assertCanViewConversation(
    userId: string,
    conversationId: string,
  ): Promise<{ conversation: Conversation; access: SiteAccess }> {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId, deletedAt: IsNull() },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    const access = await this.assertCanAccessSite(userId, conversation.siteId);
    return { conversation, access };
  }

  async assertCanReplyToConversation(
    userId: string,
    conversationId: string,
  ): Promise<Conversation> {
    const result = await this.assertCanViewConversation(userId, conversationId);
    if (
      !result.conversation.assignedOperatorId ||
      result.conversation.assignedOperatorId === userId
    ) {
      return result.conversation;
    }
    const participant = await this.participantRepository.findOne({
      where: {
        conversationId,
        userId,
        role: ConversationParticipantRoles.PARTICIPANT,
        endedAt: IsNull(),
      },
    });
    if (!participant) {
      throw new ForbiddenException(
        'Only the assignee or an active participant can reply',
      );
    }
    return result.conversation;
  }

  isAdmin(access: SiteAccess): boolean {
    return access.role === SiteMemberRole.ADMIN;
  }

  assertCanManageAccess(access: SiteAccess): void {
    if (!this.isAdmin(access)) {
      throw new ForbiddenException(
        'Only site owners and admins can manage members',
      );
    }
  }
}
