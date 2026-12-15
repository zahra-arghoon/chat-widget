import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, IsNull, Repository } from 'typeorm';
import { SiteMember } from './entities/site-members.entity';
import { SiteMemberRole } from './enums/site-member.enum';
import { User } from '../users/entities/user.entity';
import { AuthorizationService } from '../authorization/authorization.service';
import { Conversation } from '../conversations/entities/conversation.entity';
import { ConversationStatus } from '../conversations/enums/conversation.enum';
import { In } from 'typeorm';
import { CreateSiteMemberDto } from './dto/create-site-member.dto';
import { InvitesService } from '../auth/invites.service';
import { Site } from 'src/sites/entities/site.entity';
import { maskPhone } from './helper-functions/helper-functions';
import { OperatorStatusService } from '../operator-status/operator-status.service';

@Injectable()
export class SiteMembersService {
  constructor(
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    private readonly authorizationService: AuthorizationService,
    private readonly invitesService: InvitesService,
    private readonly operatorStatusService: OperatorStatusService,
  ) {}

  async addMember(
    siteId: string,
    dto: CreateSiteMemberDto,
    actorUserId: string,
  ) {
    await this.authorizationService.assertCanManageMembers(actorUserId, siteId);

    const email = dto.email.toLowerCase();

    const existingUser = await this.userRepository.findOne({
      where: { email: ILike(email), deletedAt: IsNull() },
    });
    if (existingUser) {
      const existingMember = await this.siteMemberRepository.findOne({
        where: { userId: existingUser.id, siteId, deletedAt: IsNull() },
      });
      if (existingMember) {
        throw new ConflictException('User is already a member of this site');
      }
    }

    const { invite, token } = await this.invitesService.createSiteInvite({
      email,
      siteId,
      role: dto.role || SiteMemberRole.OPERATOR,
      invitedByUserId: actorUserId,
    });
    await this.invitesService.sendInviteEmail(invite, token, !!existingUser);

    return {
      invite: {
        id: invite.id,
        email: ILike(invite.email),
        role: invite.role,
        expiresAt: invite.expiresAt,
        status: 'pending' as const,
      },
    };
  }

  async listMembers(siteId: string, actorUserId: string) {
    await this.authorizationService.assertCanAccessSite(actorUserId, siteId);

    const members = await this.siteMemberRepository.find({
      where: { siteId, deletedAt: IsNull() },
      relations: ['user'],
      order: { createdAt: 'ASC' },
    });

    const pendingInvites = await this.invitesService.listPendingForSite(siteId);

    return {
      members: members.map((member) => ({
        id: member.id,
        userId: member.userId,
        status: 'active' as const,
        role: member.role,
        email: member.user.email,
        name: member.user.name,
        phone: maskPhone(member.user.phone),
        lastLogin: member.user.lastLogin,
      })),
      pendingInvites: pendingInvites.map((invite) => ({
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        lastSentAt: invite.lastSentAt,
      })),
    };
  }

  async resendInvite(siteId: string, inviteId: string, actorUserId: string) {
    await this.authorizationService.assertCanManageMembers(actorUserId, siteId);
    const { invite, token } = await this.invitesService.resendInvite(
      inviteId,
      siteId,
    );
    const existingUser = await this.userRepository.findOne({
      where: {
        email: invite.email,
        deletedAt: IsNull(),
      },
    });

    await this.invitesService.sendInviteEmail(invite, token, !!existingUser);
    return {
      invite: {
        id: invite.id,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        lastSentAt: invite.lastSentAt,
        status: 'pending' as const,
      },
    };
  }

  async revokeInvite(siteId: string, inviteId: string, actorUserId: string) {
    await this.authorizationService.assertCanManageMembers(actorUserId, siteId);
    await this.invitesService.revokeInvite(inviteId, siteId);
  }

  async updateRole(
    siteId: string,
    memberId: string,
    role: SiteMemberRole,
    actorUserId: string,
  ): Promise<SiteMember> {
    const { site } = await this.authorizationService.assertCanManageMembers(
      actorUserId,
      siteId,
    );
    if (actorUserId === memberId) {
      throw new ForbiddenException('you can not change your own role');
    }
    const member = await this.siteMemberRepository.findOne({
      where: { userId: memberId, siteId, deletedAt: IsNull() },
    });
    if (!member) {
      throw new NotFoundException('Site member not found');
    }
    if (site.ownerId === memberId) {
      throw new ForbiddenException(
        'You cannot change the site owner membership',
      );
    }
    member.role = role;
    return this.siteMemberRepository.save(member);
  }

  async removeMember(
    siteId: string,
    memberId: string,
    actorUserId: string,
    reassignToUserId?: string,
  ): Promise<void> {
    const access = await this.authorizationService.assertCanManageMembers(
      actorUserId,
      siteId,
    );
    const member = await this.siteMemberRepository.findOne({
      where: { userId: memberId, siteId, deletedAt: IsNull() },
    });
    if (!member) {
      throw new NotFoundException('Site member not found');
    }
    if (member.userId === actorUserId) {
      throw new ForbiddenException('You cannot remove yourself from the site.');
    }
    if (member.userId === access.site.ownerId) {
      throw new ForbiddenException(
        'The site owner cannot be removed. Transfer ownership first.',
      );
    }
    const openCount = await this.conversationRepository.count({
      where: {
        assignedOperatorId: member.userId,
        siteId,
        status: ConversationStatus.OPEN,
      },
    });

    if (openCount > 0) {
      if (!reassignToUserId) {
        throw new ConflictException({
          code: 'MEMBER_HAS_ACTIVE_CONVERSATIONS',
          message: 'Member has active conversations that must be reassigned.',
          activeConversationCount: openCount,
        });
      }
      await this.authorizationService.assertCanAccessSite(
        reassignToUserId,
        siteId,
      );
      await this.operatorStatusService.assertCanReceiveNewAssignment(
        reassignToUserId,
        siteId,
      );
      await this.conversationRepository.update(
        {
          assignedOperatorId: member.userId,
          siteId,
          status: ConversationStatus.OPEN,
        },
        { assignedOperatorId: reassignToUserId },
      );

      //TO CHECK: update conversation participant as reassignToUserId is the new assignee
    }

    await this.siteMemberRepository.softDelete(member.id);
  }
}
