import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Files } from '../files/entities/file.entity';
import { Visitor } from '../visitors/entities/visitors.entity';
import { ConversationParticipant } from '../conversation-participants/entities/conversation-participants.entity';
import {
  ConversationPriority,
  ConversationStatus,
} from './enums/conversation.enum';
import { Site } from '../sites/entities/site.entity';
import { ConversationParticipantRoles } from '../conversation-participants/enums/conversation-participant.enum';
import { SenderType } from './enums/message.enum';
import { AuthorizationService } from '../authorization/authorization.service';
import { ConversationEvent } from './entities/conversation-event.entity';
import { ConversationEventType } from './enums/conversation-event.enum';
import { ConversationJoinRequest } from './entities/conversation-join-request.entity';
import {
  ConversationJoinRequestStatus,
  ConversationJoinRequestType,
} from './enums/conversation-join-request.enum';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';
import { CreateVisitorMessageDto } from './dto/create-visitor-message.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { RealtimeGateway } from '../realtime/realtime.module';
import { SiteMemberRole } from 'src/site-members/enums/site-member.enum';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { OperatorStatus } from '../operator-status/entities/operator-status.entity';
import { Status as OperatorAvailabilityStatus } from '../operator-status/enums/operator-status.enum';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { OperatorStatusService } from '../operator-status/operator-status.service';
import { BulkAssignConversationsDto } from './dto/bulk-assign-conversations.dto';
import { BulkTransferConversationsDto } from './dto/bulk-transfer-conversations.dto';

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(ConversationParticipant)
    private readonly participantRepository: Repository<ConversationParticipant>,
    @InjectRepository(ConversationEvent)
    private readonly eventRepository: Repository<ConversationEvent>,
    @InjectRepository(ConversationJoinRequest)
    private readonly joinRequestRepository: Repository<ConversationJoinRequest>,
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(Visitor)
    private readonly visitorRepository: Repository<Visitor>,
    @InjectRepository(Files)
    private readonly fileRepository: Repository<Files>,
    @InjectRepository(SiteConfig)
    private readonly siteConfigRepository: Repository<SiteConfig>,
    @InjectRepository(OperatorStatus)
    private readonly operatorStatusRepository: Repository<OperatorStatus>,
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
    private readonly authorizationService: AuthorizationService,
    private readonly visitorSessionsService: VisitorSessionsService,
    private readonly operatorStatusService: OperatorStatusService,
    @Optional() private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  private async recordEvent(
    manager: EntityManager,
    conversationId: string,
    type: ConversationEventType,
    actorUserId: string | null,
    metadata: Record<string, unknown> = {},
  ) {
    const event = manager.create(ConversationEvent, {
      conversationId,
      type,
      actorUserId,
      metadata,
    });
    await manager.save(event);
  }
  private async ensureParticipant(
    manager: EntityManager,
    conversationId: string,
    userId: string,
  ): Promise<ConversationParticipant> {
    const active = await manager.findOne(ConversationParticipant, {
      where: { conversationId, userId, endedAt: IsNull() },
    });
    if (active) return active;
    return manager.save(
      manager.create(ConversationParticipant, {
        conversationId,
        userId,
        role: ConversationParticipantRoles.PARTICIPANT,
        startedAt: new Date(),
        endedAt: null,
      }),
    );
  }
  private async openAssigneeHistory(
    manager: EntityManager,
    conversationId: string,
    userId: string,
  ) {
    const active = await manager.findOne(ConversationParticipant, {
      where: { conversationId, userId, endedAt: IsNull() },
    });
    if (active) {
      active.role = ConversationParticipantRoles.ASSIGNEE;
      await manager.save(active);
      return;
    }
    const participant = manager.create(ConversationParticipant, {
      conversationId,
      userId,
      role: ConversationParticipantRoles.ASSIGNEE,
      startedAt: new Date(),
      endedAt: null,
    });
    await manager.save(participant);
  }
  private async closeActiveAssignee(
    manager: EntityManager,
    conversationId: string,
  ) {
    await manager
      .createQueryBuilder()
      .update(ConversationParticipant)
      .set({ endedAt: new Date() })
      .where('conversation_id = :conversationId', { conversationId })
      .andWhere('role = :role', { role: ConversationParticipantRoles.ASSIGNEE })
      .andWhere('ended_at IS NULL')
      .execute();
  }
  async startOrContinueConversation(
    dto: CreateVisitorMessageDto,
    sessionToken: string,
  ): Promise<{
    conversation: Conversation;
    message: Message;
    visitor: Visitor;
  }> {
    if (!dto.text && !dto.fileId) {
      throw new BadRequestException(
        'At least one of text or file must be sent',
      );
    }

    const session =
      await this.visitorSessionsService.findActiveByToken(sessionToken);
    if (session.visitor.siteId !== dto.siteId) {
      throw new ForbiddenException(
        'Visitor session does not belong to this site',
      );
    }

    const site = await this.siteRepository.findOne({
      where: { id: dto.siteId, deletedAt: IsNull() },
    });
    if (!site) {
      throw new NotFoundException('Site not found');
    }

    return this.conversationRepository.manager.transaction(async (manager) => {
      const visitor = await manager.findOneByOrFail(Visitor, {
        id: session.visitorId,
        deletedAt: IsNull(),
      });

      let conversation = await manager.findOne(Conversation, {
        where: {
          siteId: dto.siteId,
          visitorId: visitor.id,
          status: In([
            ConversationStatus.OPEN,
            ConversationStatus.RESOLVED,
          ]),
          deletedAt: IsNull(),
        },
        order: { updatedAt: 'DESC' },
      });

      if (!conversation) {
        conversation = manager.create(Conversation, {
          siteId: dto.siteId,
          visitorId: visitor.id,
          assignedOperatorId: null,
          status: ConversationStatus.OPEN,
          priority: ConversationPriority.NORMAL,
          adminAnswered: false,
        });
        conversation = await manager.save(conversation);

        await this.recordEvent(
          manager,
          conversation.id,
          ConversationEventType.CREATED,
          null,
          { visitorPublicId: visitor.publicId },
        );
      }

      conversation = await manager.findOneOrFail(Conversation, {
        where: { id: conversation.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (conversation.status === ConversationStatus.RESOLVED) {
        conversation.status = ConversationStatus.OPEN;
        conversation.closedAt = null;
        await this.recordEvent(
          manager,
          conversation.id,
          ConversationEventType.STATUS_CHANGED,
          null,
          { from: ConversationStatus.RESOLVED, to: ConversationStatus.OPEN },
        );
      }

      if (dto.fileId) {
        const result = await manager.update(
          Files,
          { id: dto.fileId, siteId: dto.siteId },
          { conversationId: conversation.id },
        );
        if (result.affected === 0) {
          throw new NotFoundException(`File with id ${dto.fileId} not found`);
        }
      }

      const message = manager.create(Message, {
        conversationId: conversation.id,
        senderId: visitor.id,
        senderType: SenderType.VISITOR,
        text: dto.text,
        fileId: dto.fileId || null,
        replyToId: dto.replyToId || null,
      });
      const savedMessage = await manager.save(message);

      conversation.adminAnswered = false;
      await manager.save(conversation);
      visitor.lastSeenAt = new Date();
      await manager.save(visitor);

      //To check: is this working?
      this.realtimeGateway?.emitToConversation(
        conversation.id,
        'message',
        savedMessage,
      );
      this.realtimeGateway?.emitToSite(dto.siteId, 'conversation_updated', {
        conversationId: conversation.id,
      });

      return { conversation, message: savedMessage, visitor };
    });
  }
  async findInbox(siteId: string, userId: string) {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    const conversations = await this.conversationRepository.find({
      where: {
        siteId,
        status: Not(In([ConversationStatus.CLOSED])),
        deletedAt: IsNull(),
      },
      relations: ['visitor', 'assignedOperator'],
      order: { updatedAt: 'DESC' },
    });
    const conversationIds = conversations.map(
      (conversation) => conversation.id,
    );
    const messages = conversationIds.length
      ? await this.messageRepository.find({
          where: {
            conversationId: In(conversationIds),
            deletedAt: IsNull(),
          },
          order: { createdAt: 'DESC' },
        })
      : [];
    const messageSummaries = new Map<string, { lastMessage: Message }>();
    for (const message of messages) {
      if (!messageSummaries.has(message.conversationId)) {
        messageSummaries.set(message.conversationId, {
          lastMessage: message,
        });
      }
    }

    const activeParticipantConversationIds = conversationIds.length
      ? new Set(
          (
            await this.participantRepository.find({
              where: {
                conversationId: In(conversationIds),
                userId,
                role: ConversationParticipantRoles.PARTICIPANT,
                endedAt: IsNull(),
              },
              select: { conversationId: true },
            })
          ).map((participant) => participant.conversationId),
        )
      : new Set<string>();

    const inbox = {
      queue: [],
      assignedToMe: [],
      participating: [],
      otherOperators: [],
    } as Record<string, unknown[]>;

    for (const conversation of conversations) {
      const messageSummary = messageSummaries.get(conversation.id);
      const item = {
        id: conversation.id,
        status: conversation.status,
        priority: conversation.priority,
        title: conversation.title,
        updatedAt: conversation.updatedAt,
        needsAnswer:
          !conversation.adminAnswered &&
          (conversation.assignedOperatorId === userId ||
            activeParticipantConversationIds.has(conversation.id)),
        visitor: conversation.visitor
          ? {
              id: conversation.visitor.id,
              name: conversation.visitor.name,
              email: conversation.visitor.email,
              publicId: conversation.visitor.publicId,
            }
          : null,
        assignedOperator: conversation.assignedOperator
          ? {
              id: conversation.assignedOperator.id,
              name: conversation.assignedOperator.name,
              email: conversation.assignedOperator.email,
            }
          : null,
        lastMessage: messageSummary
          ? {
              text: messageSummary.lastMessage.text,
              senderType: messageSummary.lastMessage.senderType,
              createdAt: messageSummary.lastMessage.createdAt,
            }
          : null,
      };

      if (conversation.assignedOperatorId === userId) {
        inbox.assignedToMe.push(item);
      } else if (activeParticipantConversationIds.has(conversation.id)) {
        inbox.participating.push(item);
      } else if (!conversation.assignedOperatorId) {
        inbox.queue.push(item);
      } else {
        inbox.otherOperators.push(item);
      }
    }

    return inbox;
  }
  async findAttention(siteId: string, userId: string) {
    await this.authorizationService.assertCanManageMembers(userId, siteId);
    const config = await this.siteConfigRepository.findOne({
      where: { siteId },
    });
    if (!config) throw new NotFoundException('Site config not found');

    const conversations = await this.conversationRepository.find({
      where: {
        siteId,
        status: ConversationStatus.OPEN,
        adminAnswered: false,
        deletedAt: IsNull(),
      },
      relations: ['visitor', 'assignedOperator'],
      order: { updatedAt: 'DESC' },
    });
    if (!conversations.length) {
      return { thresholdSeconds: config.waitThresholdSeconds, groups: [] };
    }

    const conversationIds = conversations.map(
      (conversation) => conversation.id,
    );
    const [visitorMessages, participants] = await Promise.all([
      this.messageRepository.find({
        where: {
          conversationId: In(conversationIds),
          senderType: SenderType.VISITOR,
          deletedAt: IsNull(),
        },
        order: { createdAt: 'DESC' },
      }),
      this.participantRepository.find({
        where: {
          conversationId: In(conversationIds),
          role: ConversationParticipantRoles.PARTICIPANT,
          endedAt: IsNull(),
        },
      }),
    ]);
    const latestVisitorMessageByConversation = new Map<string, Message>();
    for (const message of visitorMessages) {
      if (!latestVisitorMessageByConversation.has(message.conversationId)) {
        latestVisitorMessageByConversation.set(message.conversationId, message);
      }
    }
    const participantConversationIds = new Set(
      participants.map((participant) => participant.conversationId),
    );
    const assigneeIds = [
      ...new Set(
        conversations.flatMap((conversation) =>
          conversation.assignedOperatorId
            ? [conversation.assignedOperatorId]
            : [],
        ),
      ),
    ];
    const members = assigneeIds.length
      ? await this.siteMemberRepository.find({
          where: { siteId, userId: In(assigneeIds), deletedAt: IsNull() },
        })
      : [];
    const memberIdByUserId = new Map(
      members.map((member) => [member.userId, member.id]),
    );
    const statuses = members.length
      ? await this.operatorStatusRepository.find({
          where: { siteMemberId: In(members.map((member) => member.id)) },
        })
      : [];
    const statusByMemberId = new Map(
      statuses.map((status) => [status.siteMemberId, status.status]),
    );
    const now = Date.now();
    const grouped = new Map<
      string,
      {
        key: string;
        operator: { id: string; name: string | null; email: string } | null;
        status: OperatorAvailabilityStatus | null;
        conversations: Array<Record<string, unknown>>;
      }
    >();

    for (const conversation of conversations) {
      const latestVisitorMessage = latestVisitorMessageByConversation.get(
        conversation.id,
      );
      if (!latestVisitorMessage) continue;
      const waitSeconds = Math.floor(
        (now - latestVisitorMessage.createdAt.getTime()) / 1000,
      );
      if (waitSeconds < config.waitThresholdSeconds) continue;
      const key = conversation.assignedOperatorId || 'unassigned';
      const memberId = conversation.assignedOperatorId
        ? memberIdByUserId.get(conversation.assignedOperatorId)
        : undefined;
      const status = memberId
        ? statusByMemberId.get(memberId) || OperatorAvailabilityStatus.OFFLINE
        : null;
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          operator: conversation.assignedOperator
            ? {
                id: conversation.assignedOperator.id,
                name: conversation.assignedOperator.name,
                email: conversation.assignedOperator.email,
              }
            : null,
          status,
          conversations: [],
        });
      }
      grouped.get(key)!.conversations.push({
        id: conversation.id,
        status: conversation.status,
        priority: conversation.priority,
        title: conversation.title,
        visitor: conversation.visitor
          ? {
              id: conversation.visitor.id,
              name: conversation.visitor.name,
              email: conversation.visitor.email,
              publicId: conversation.visitor.publicId,
            }
          : null,
        lastMessage: {
          text: latestVisitorMessage.text,
          createdAt: latestVisitorMessage.createdAt,
        },
        waitingSince: latestVisitorMessage.createdAt,
        waitSeconds,
        assigneeAway: status === OperatorAvailabilityStatus.AWAY,
        hasActiveParticipant: participantConversationIds.has(conversation.id),
      });
    }

    return {
      thresholdSeconds: config.waitThresholdSeconds,
      groups: [...grouped.values()]
        .map((group) => {
          const waits = group.conversations.map((conversation) =>
            Number(conversation.waitSeconds),
          );
          return {
            ...group,
            waitingConversationCount: group.conversations.length,
            oldestWaitSeconds: Math.max(...waits),
            oldestWaitingSince: group.conversations.reduce<Date>(
              (oldest, conversation) => {
                const waitingSince = conversation.waitingSince as Date;
                return waitingSince < oldest ? waitingSince : oldest;
              },
              group.conversations[0].waitingSince as Date,
            ),
          };
        })
        .sort(
          (left, right) => right.oldestWaitSeconds - left.oldestWaitSeconds,
        ),
    };
  }
  //TO CHECK: do we need this route?
  async findOne(id: string, userId: string): Promise<Conversation> {
    await this.authorizationService.assertCanViewConversation(userId, id);
    const conversation = await this.conversationRepository.findOne({
      where: { id },
      relations: [
        'visitor',
        'assignedOperator',
        'participants',
        'events',
        'conversationTags',
        'conversationTags.tag',
      ],
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }
    return conversation;
  }
  async update(
    id: string,
    dto: UpdateConversationDto,
    userId: string,
  ): Promise<Conversation> {
    const { conversation } =
      await this.authorizationService.assertCanViewConversation(userId, id);

    return this.conversationRepository.manager.transaction(async (manager) => {
      if (dto.status && dto.status !== conversation.status) {
        const previous = conversation.status;
        conversation.status = dto.status;
        if (
          dto.status === ConversationStatus.CLOSED ||
          dto.status === ConversationStatus.RESOLVED
        ) {
          conversation.closedAt = new Date();
        }
        await this.recordEvent(
          manager,
          conversation.id,
          ConversationEventType.STATUS_CHANGED,
          userId,
          { from: previous, to: dto.status },
        );
      }

      if (dto.priority && dto.priority !== conversation.priority) {
        const previous = conversation.priority;
        conversation.priority = dto.priority;
        await this.recordEvent(
          manager,
          conversation.id,
          ConversationEventType.PRIORITY_CHANGED,
          userId,
          { from: previous, to: dto.priority },
        );
      }

      if (dto.title !== undefined) {
        conversation.title = dto.title;
      }

      return manager.save(conversation);
    });
  }
  async transfer(
    conversationId: string,
    newOperatorId: string,
    actorUserId: string,
  ): Promise<Conversation> {
    const { conversation, access } =
      await this.authorizationService.assertCanViewConversation(
        actorUserId,
        conversationId,
      );

    if (
      conversation.assignedOperatorId !== actorUserId &&
      !this.authorizationService.isAdmin(access)
    ) {
      throw new ForbiddenException(
        'Only the current assignee, site admins, or owners can assign conversations',
      );
    }

    await this.prepareAssignmentTarget(conversation.siteId, newOperatorId);

    return this.executeAssignment({
      conversationId,
      siteId: conversation.siteId,
      newOperatorId,
      actorUserId,
    });
  }
  private async prepareAssignmentTarget(
    siteId: string,
    operatorId: string,
  ): Promise<SiteMember> {
    const targetMember = await this.siteMemberRepository.findOne({
      where: {
        userId: operatorId,
        siteId,
        deletedAt: IsNull(),
      },
    });
    if (!targetMember) {
      throw new ForbiddenException(
        'The target operator is not an active site member',
      );
    }
    await this.operatorStatusService.assertMemberCanReceiveNewAssignment(
      targetMember,
    );
    return targetMember;
  }
  private async executeAssignment(context: {
    conversationId: string;
    siteId: string;
    newOperatorId: string;
    actorUserId: string;
  }): Promise<Conversation> {
    const saved = await this.conversationRepository.manager.transaction(
      (manager) => this.applyAssignment(manager, context),
    );
    this.realtimeGateway?.emitToSite(context.siteId, 'conversation_updated', {
      conversationId: context.conversationId,
    });
    return saved;
  }
  private async applyAssignment(
    manager: EntityManager,
    context: {
      conversationId: string;
      siteId: string;
      newOperatorId: string;
      actorUserId: string;
    },
    options: { eventMetadata?: Record<string, unknown> } = {},
    lockedConversation?: Conversation,
  ): Promise<Conversation> {
    const conversation =
      lockedConversation ??
      (await manager.findOneOrFail(Conversation, {
        where: { id: context.conversationId },
        lock: { mode: 'pessimistic_write' },
      }));
    if (conversation.siteId !== context.siteId) {
      throw new ConflictException(
        'Conversation site changed before assignment could be completed',
      );
    }
    const previousOperatorId = conversation.assignedOperatorId;
    if (previousOperatorId === context.newOperatorId) return conversation;

    await this.closeActiveAssignee(manager, context.conversationId);
    conversation.assignedOperatorId = context.newOperatorId;
    const updated = await manager.save(conversation);
    await manager.update(
      Message,
      {
        conversationId: context.conversationId,
        senderType: SenderType.VISITOR,
      },
      { readAt: null },
    );
    await this.openAssigneeHistory(
      manager,
      context.conversationId,
      context.newOperatorId,
    );
    await this.recordEvent(
      manager,
      context.conversationId,
      ConversationEventType.REASSIGNED,
      context.actorUserId,
      {
        from: previousOperatorId,
        to: context.newOperatorId,
        ...options.eventMetadata,
      },
    );
    return updated;
  }
  async requestJoin(
    conversationId: string,
    type: ConversationJoinRequestType,
    userId: string,
  ): Promise<ConversationJoinRequest> {
    const { conversation } =
      await this.authorizationService.assertCanViewConversation(
        userId,
        conversationId,
      );
    if (!conversation.assignedOperatorId) {
      throw new ConflictException(
        'Reply to an unassigned conversation to become its assignee',
      );
    }
    if (conversation.assignedOperatorId === userId) {
      throw new ConflictException('You are already allowed to reply');
    }
    const active = await this.participantRepository.findOne({
      where: { conversationId, userId, endedAt: IsNull() },
    });
    if (active) throw new ConflictException('You are already a participant');
    const request = this.joinRequestRepository.create({
      conversationId,
      requesterUserId: userId,
      type,
      status: ConversationJoinRequestStatus.PENDING,
    });
    try {
      const saved = await this.joinRequestRepository.save(request);
      await this.recordEvent(
        this.joinRequestRepository.manager,
        conversationId,
        ConversationEventType.PARTICIPANT_JOIN_REQUESTED,
        userId,
        { requestId: saved.id, type },
      );
      return saved;
    } catch {
      throw new ConflictException(
        'You already have a pending request for this conversation',
      );
    }
  }
  async resolveJoinRequest(
    conversationId: string,
    requestId: string,
    approve: boolean,
    actorUserId: string,
  ): Promise<ConversationJoinRequest> {
    const { conversation, access } =
      await this.authorizationService.assertCanViewConversation(
        actorUserId,
        conversationId,
      );

    if (
      conversation.assignedOperatorId !== actorUserId &&
      !this.authorizationService.isAdmin(access)
    ) {
      throw new ForbiddenException(
        'Only the assignee or an admin can resolve requests',
      );
    }
    return this.conversationRepository.manager.transaction(async (manager) => {
      const request = await manager.findOne(ConversationJoinRequest, {
        where: { id: requestId, conversationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request || request.status !== ConversationJoinRequestStatus.PENDING)
        throw new NotFoundException('Pending request not found');
      const locked = await manager.findOneOrFail(Conversation, {
        where: { id: conversationId },
        lock: { mode: 'pessimistic_write' },
      });
      request.status = approve
        ? ConversationJoinRequestStatus.APPROVED
        : ConversationJoinRequestStatus.REJECTED;
      request.resolvedByUserId = actorUserId;
      request.resolvedAt = new Date();
      if (approve) {
        if (request.type === ConversationJoinRequestType.TAKEOVER) {
          await this.prepareAssignmentTarget(
            locked.siteId,
            request.requesterUserId,
          );
          await this.applyAssignment(
            manager,
            {
              conversationId,
              siteId: locked.siteId,
              newOperatorId: request.requesterUserId,
              actorUserId,
            },
            { eventMetadata: { requestId } },
            locked,
          );
        } else {
          //type:participate
          await this.ensureParticipant(
            manager,
            conversationId,
            request.requesterUserId,
          );
        }
        await this.recordEvent(
          manager,
          conversationId,
          ConversationEventType.PARTICIPANT_JOIN_APPROVED,
          actorUserId,
          {
            requestId,
            requesterUserId: request.requesterUserId,
            type: request.type,
          },
        );
      } else {
        await this.recordEvent(
          manager,
          conversationId,
          ConversationEventType.PARTICIPANT_JOIN_REJECTED,
          actorUserId,
          {
            requestId,
            requesterUserId: request.requesterUserId,
            type: request.type,
          },
        );
      }
      return manager.save(request);
    });
  }

  async bulkAssignDirect(
    dto: BulkAssignConversationsDto,
    actorUserId: string,
  ): Promise<Conversation[]> {
    await this.authorizationService.assertCanManageMembers(
      actorUserId,
      dto.siteId,
    );
    await this.prepareAssignmentTarget(dto.siteId, dto.operatorId);
    return this.executeBulkAssignment({
      siteId: dto.siteId,
      conversationIds: dto.conversationIds,
      newOperatorId: dto.operatorId,
      actorUserId,
    });
  }

  private async executeBulkAssignment(context: {
    siteId: string;
    conversationIds: string[];
    newOperatorId: string;
    actorUserId: string;
  }): Promise<Conversation[]> {
    const conversations = await this.conversationRepository.manager.transaction(
      async (manager) => {
        const locked = await manager.find(Conversation, {
          where: {
            id: In(context.conversationIds),
            siteId: context.siteId,
            deletedAt: IsNull(),
          },
          lock: { mode: 'pessimistic_write' },
        });
        if (locked.length !== context.conversationIds.length) {
          throw new NotFoundException(
            'One or more conversations were not found in this site',
          );
        }
        const lockedById = new Map(
          locked.map((conversation) => [conversation.id, conversation]),
        );
        const updated: Conversation[] = [];
        for (const conversationId of context.conversationIds) {
          updated.push(
            await this.applyAssignment(
              manager,
              {
                conversationId,
                siteId: context.siteId,
                newOperatorId: context.newOperatorId,
                actorUserId: context.actorUserId,
              },
              {},
              lockedById.get(conversationId),
            ),
          );
        }
        return updated;
      },
    );
    this.realtimeGateway?.emitToSite(context.siteId, 'conversation_updated', {
      conversationIds: context.conversationIds,
    });
    return conversations;
  }

  async bulkTransfer(
    dto: BulkTransferConversationsDto,
    actorUserId: string,
  ): Promise<Conversation[]> {
    const access = await this.authorizationService.assertCanAccessSite(
      actorUserId,
      dto.siteId,
    );
    if (
      dto.fromOperatorId !== actorUserId &&
      !this.authorizationService.isAdmin(access)
    ) {
      throw new ForbiddenException(
        'Only an admin can transfer another operator’s conversations',
      );
    }
    await this.prepareAssignmentTarget(dto.siteId, dto.newOperatorId);
    const conversations = await this.conversationRepository.manager.transaction(
      async (manager) => {
        const locked = await manager.find(Conversation, {
          where: {
            siteId: dto.siteId,
            assignedOperatorId: dto.fromOperatorId,
            status: ConversationStatus.OPEN,
            deletedAt: IsNull(),
          },
          lock: { mode: 'pessimistic_write' },
        });
        const updated: Conversation[] = [];
        for (const conversation of locked) {
          updated.push(
            await this.applyAssignment(
              manager,
              {
                conversationId: conversation.id,
                siteId: dto.siteId,
                newOperatorId: dto.newOperatorId,
                actorUserId,
              },
              {},
              conversation,
            ),
          );
        }
        return updated;
      },
    );
    if (conversations.length) {
      this.realtimeGateway?.emitToSite(dto.siteId, 'conversation_updated', {
        conversationIds: conversations.map((conversation) => conversation.id),
      });
    }
    return conversations;
  }

  async addParticipantDirect(
    conversationId: string,
    userId: string,
    actorUserId: string,
  ): Promise<ConversationParticipant> {
    const { conversation, access } =
      await this.authorizationService.assertCanViewConversation(
        actorUserId,
        conversationId,
      );
    if (!this.authorizationService.isAdmin(access)) {
      throw new ForbiddenException('Only an admin can add participants');
    }
    const targetMember = await this.siteMemberRepository.findOne({
      where: { userId, siteId: conversation.siteId, deletedAt: IsNull() },
    });
    if (!targetMember) {
      throw new ForbiddenException(
        'The participant must be an active site member',
      );
    }
    return this.conversationRepository.manager.transaction((manager) =>
      this.ensureParticipant(manager, conversationId, userId),
    );
  }
  async removeParticipantDirect(
    conversationId: string,
    userId: string,
    actorUserId: string,
  ): Promise<void> {
    const { conversation, access } =
      await this.authorizationService.assertCanViewConversation(
        actorUserId,
        conversationId,
      );
    this.authorizationService.assertCanManageAccess(access);
    // Remove an assignee.
    if (conversation.assignedOperatorId === userId)
      throw new ConflictException(
        'Reassign the conversation instead of removing its assignee',
      );
    const result = await this.participantRepository.update(
      { conversationId, userId, endedAt: IsNull() },
      { endedAt: new Date() },
    );
    if (!result.affected)
      throw new NotFoundException('Active participant not found');
    await this.recordEvent(
      this.participantRepository.manager,
      conversationId,
      ConversationEventType.PARTICIPANT_REMOVED,
      actorUserId,
      { userId },
    );
  }
  async removeWithCascade(id: string, userId: string): Promise<void> {
    const { conversation, access } =
      await this.authorizationService.assertCanViewConversation(userId, id);

    if (!this.authorizationService.isAdmin(access)) {
      throw new ForbiddenException('Only admin can delete conversations');
    }

    if (
      ![ConversationStatus.RESOLVED, ConversationStatus.CLOSED].includes(
        conversation.status,
      )
    ) {
      throw new BadRequestException(
        'Only resolved or closed conversations can be deleted',
      );
    }
    // closed conversations are already set ended for participants but
    //  we need to set ended for participants of resolved conversations
    await this.conversationRepository.manager.transaction(async (manager) => {
      await manager.update(
        ConversationParticipant,
        { conversationId: id, endedAt: IsNull() },
        { endedAt: new Date() },
      );

      await manager
        .createQueryBuilder()
        .softDelete()
        .from(Message)
        .where('conversation_id = :id', { id })
        .andWhere('deleted_at IS NULL')
        .execute();

      await manager
        .createQueryBuilder()
        .softDelete()
        .from(Files)
        .where('conversation_id = :id', { id })
        .andWhere('deleted_at IS NULL')
        .execute();

      await manager.softRemove(Conversation, conversation);
    });
  }
  async removeAllForSiteForUser(
    siteId: string,
    userId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const access = await this.authorizationService.assertCanAccessSite(
      userId,
      siteId,
    );
    if (!access.isOwner) {
      throw new ForbiddenException('Only site owners can delete conversations');
    }
    await this.removeAllForSite(siteId, manager);
  }
  async removeAllForSite(
    siteId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const run = async (tx: EntityManager) => {
      await tx
        .createQueryBuilder()
        .update(ConversationParticipant)
        .set({ endedAt: new Date() })
        .where(
          'conversation_id IN (SELECT id FROM conversations WHERE site_id = :siteId AND deleted_at IS NULL)',
          { siteId },
        )
        .andWhere('ended_at IS NULL')
        .execute();

      await tx
        .createQueryBuilder()
        .softDelete()
        .from(Message)
        .where(
          'conversation_id IN (SELECT id FROM conversations WHERE site_id = :siteId AND deleted_at IS NULL)',
          { siteId },
        )
        .execute();

      await tx
        .createQueryBuilder()
        .softDelete()
        .from(Files)
        .where(
          'conversation_id IN (SELECT id FROM conversations WHERE site_id = :siteId AND deleted_at IS NULL)',
          { siteId },
        )
        .execute();

      await tx
        .createQueryBuilder()
        .softDelete()
        .from(Conversation)
        .where('site_id = :siteId', { siteId })
        .execute();
    };

    if (manager) {
      await run(manager);
    } else {
      await this.conversationRepository.manager.transaction(run);
    }
  }
}
