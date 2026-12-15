import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { Message } from './entities/message.entity';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { AuthorizationService } from '../authorization/authorization.service';
import { SenderType } from './enums/message.enum';
import { ConversationEvent } from './entities/conversation-event.entity';
import { ConversationEventType } from './enums/conversation-event.enum';
import { Conversation } from './entities/conversation.entity';
import { ConversationParticipant } from '../conversation-participants/entities/conversation-participants.entity';
import { ConversationParticipantRoles } from '../conversation-participants/enums/conversation-participant.enum';
import { RealtimeGateway } from '../realtime/realtime.module';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';
import { OperatorStatusService } from '../operator-status/operator-status.service';

type Actor =
  | { kind: 'operator'; userId: string }
  | { kind: 'visitor'; visitorId: string };

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(ConversationEvent)
    private readonly eventRepository: Repository<ConversationEvent>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    private readonly authorizationService: AuthorizationService,
    private readonly visitorSessionsService: VisitorSessionsService,
    private readonly operatorStatusService: OperatorStatusService,
    @Optional() private readonly realtimeGateway?: RealtimeGateway,
  ) {}

  async create(conversationId: string, dto: CreateMessageDto, userId: string): Promise<Message> {
    if (!dto.text && !dto.fileId) throw new BadRequestException('At least one of text or file must be sent');
    await this.authorizationService.assertCanReplyToConversation(userId, conversationId);
    const senderType = dto.senderType || SenderType.OPERATOR;
    if (![SenderType.OPERATOR, SenderType.INTERNAL, SenderType.SYSTEM].includes(senderType)) {
      throw new BadRequestException('Invalid sender type for operator message');
    }
    const saved = await this.messageRepository.manager.transaction(async (manager) => {
      const conversation = await this.lockConversation(manager, conversationId);
      const created = await manager.save(manager.create(Message, {
        conversationId, senderId: userId, senderType, text: dto.text,
        fileId: dto.fileId || null, replyToId: dto.replyToId || null,
      }));
      if (senderType === SenderType.OPERATOR) {
        const assignedNow = !conversation.assignedOperatorId;
        if (assignedNow) {
          await this.operatorStatusService.assertCanReceiveNewAssignment(userId, conversation.siteId);
        }
        await this.ensureReplyParticipation(manager, conversation, userId);
        conversation.adminAnswered = true;
        await manager.save(conversation);
        if (assignedNow) {
          await manager.update(
            Message,
            { conversationId, senderType: SenderType.VISITOR },
            { readAt: null },
          );
          await manager.save(manager.create(ConversationEvent, {
            conversationId,
            actorUserId: userId,
            type: ConversationEventType.ASSIGNED,
            metadata: { operatorId: userId },
          }));
        }
      }
      if (senderType === SenderType.INTERNAL) {
        await manager.save(manager.create(ConversationEvent, {
          conversationId, actorUserId: userId,
          type: ConversationEventType.INTERNAL_NOTE_CREATED,
          metadata: { messageId: created.id },
        }));
      }
      return { message: created, siteId: conversation.siteId };
    });
    if (senderType === SenderType.INTERNAL) {
      this.realtimeGateway?.emitToOperatorsInConversation(conversationId, 'message', saved.message);
      this.realtimeGateway?.emitToOperatorsInConversation(conversationId, 'timeline_updated', { conversationId });
    } else {
      this.realtimeGateway?.emitToConversation(conversationId, 'message', saved.message);
    }
    this.realtimeGateway?.emitToSite(saved.siteId, 'conversation_updated', { conversationId });
    return saved.message;
  }

  async findByConversationId(conversationId: string, userId: string, includeInternal = true): Promise<Message[]> {
    await this.authorizationService.assertCanViewConversation(userId, conversationId);
    const qb = this.messageRepository.createQueryBuilder('message').withDeleted()
      .where('message.conversation_id = :conversationId', { conversationId })
      .orderBy('message.created_at', 'ASC');
    if (!includeInternal) qb.andWhere('message.sender_type != :internal', { internal: SenderType.INTERNAL });
    return qb.getMany();
  }

  async findHistory(conversationId: string, userId: string) {
    await this.authorizationService.assertCanViewConversation(userId, conversationId);
    const [messages, events] = await Promise.all([
      this.findByConversationId(conversationId, userId, true),
      this.eventRepository.find({ where: { conversationId }, relations: { actor: true }, order: { createdAt: 'ASC' } }),
    ]);
    return {
      items: [
        ...messages.map((message) => ({ type: 'message' as const, createdAt: message.createdAt, message })),
        ...events.map((event) => ({
          type: 'event' as const, createdAt: event.createdAt,
          event: {
            id: event.id, type: event.type, metadata: event.metadata, createdAt: event.createdAt,
            actor: event.actor ? { id: event.actor.id, name: event.actor.name, email: event.actor.email } : null,
          },
        })),
      ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    };
  }

  async update(id: string, dto: UpdateMessageDto, userId: string): Promise<Message> {
    const existing = await this.findMessage(id);
    await this.authorizationService.assertCanViewConversation(userId, existing.conversationId);
    return this.mutate(id, { kind: 'operator', userId }, 'edited', dto.text);
  }

  async remove(id: string, userId: string): Promise<Message> {
    const existing = await this.findMessage(id);
    await this.authorizationService.assertCanViewConversation(userId, existing.conversationId);
    return this.mutate(id, { kind: 'operator', userId }, 'deleted');
  }

  async updateForVisitor(id: string, dto: UpdateMessageDto, sessionToken: string): Promise<Message> {
    const session = await this.visitorSessionsService.findActiveByToken(sessionToken);
    return this.mutate(id, { kind: 'visitor', visitorId: session.visitorId }, 'edited', dto.text);
  }

  async removeForVisitor(id: string, sessionToken: string): Promise<Message> {
    const session = await this.visitorSessionsService.findActiveByToken(sessionToken);
    return this.mutate(id, { kind: 'visitor', visitorId: session.visitorId }, 'deleted');
  }

  async markReadByOperator(conversationId: string, userId: string): Promise<Message[]> {
    const { conversation } = await this.authorizationService.assertCanViewConversation(userId, conversationId);
    if (conversation.assignedOperatorId !== userId) {
      throw new ForbiddenException('Only the current assignee can mark visitor messages as read');
    }
    return this.markRead(conversationId, [SenderType.VISITOR]);
  }

  async markReadByVisitor(conversationId: string, sessionToken: string): Promise<Message[]> {
    const session = await this.visitorSessionsService.findActiveByToken(sessionToken);
    const conversation = await this.conversationRepository.findOne({ where: { id: conversationId, visitorId: session.visitorId } });
    if (!conversation) throw new ForbiddenException('Conversation does not belong to this visitor');
    return this.markRead(conversationId, [SenderType.OPERATOR, SenderType.SYSTEM]);
  }

  private async markRead(conversationId: string, senderTypes: SenderType[]): Promise<Message[]> {
    const messages = await this.messageRepository.find({ where: { conversationId, senderType: In(senderTypes), readAt: IsNull() } });
    if (!messages.length) return [];
    const now = new Date();
    messages.forEach((message) => (message.readAt = now));
    const saved = await this.messageRepository.save(messages);
    saved.forEach((message) => this.realtimeGateway?.emitToConversation(conversationId, 'message_updated', message));
    return saved;
  }

  private async mutate(id: string, actor: Actor, action: 'edited' | 'deleted', text?: string): Promise<Message> {
    const result = await this.messageRepository.manager.transaction(async (manager) => {
      const message = await this.findMessage(id, manager, true);
      const conversation = await this.lockConversation(manager, message.conversationId);
      await this.assertCanMutate(manager, message, actor);
      message.messageLog = [...(message.messageLog || []), {
        action, text: message.text, fileId: message.fileId, at: new Date().toISOString(),
      }];
      if (action === 'edited') {
        message.text = text!.trim();
        message.editedAt = new Date();
      } else {
        message.text = null;
        message.fileId = null;
        message.deletedAt = new Date();
      }
      const saved = await manager.save(message);
      if (actor.kind === 'operator') {
        await manager.save(manager.create(ConversationEvent, {
          conversationId: conversation.id, actorUserId: actor.userId,
          type: action === 'edited' ? ConversationEventType.MESSAGE_EDITED : ConversationEventType.MESSAGE_DELETED,
          metadata: { messageId: saved.id },
        }));
      }
      return { message: saved, siteId: conversation.siteId, operatorAction: actor.kind === 'operator' };
    });
    const message = this.withoutMessageLog(result.message);
    if (message.senderType === SenderType.INTERNAL) {
      this.realtimeGateway?.emitToOperatorsInConversation(message.conversationId, 'message_updated', message);
    } else {
      this.realtimeGateway?.emitToConversation(message.conversationId, 'message_updated', message);
    }
    if (result.operatorAction) {
      this.realtimeGateway?.emitToOperatorsInConversation(message.conversationId, 'timeline_updated', { conversationId: message.conversationId });
    }
    this.realtimeGateway?.emitToSite(result.siteId, 'conversation_updated', { conversationId: message.conversationId });
    return message;
  }

  private async assertCanMutate(manager: EntityManager, message: Message, actor: Actor): Promise<void> {
    if (message.deletedAt) throw new ConflictException('Deleted messages cannot be changed');
    if (actor.kind === 'operator') {
      if (message.senderId !== actor.userId || ![SenderType.OPERATOR, SenderType.INTERNAL].includes(message.senderType)) {
        throw new ForbiddenException('You can only change your own messages');
      }
      if (message.senderType === SenderType.INTERNAL) return;
    } else if (message.senderId !== actor.visitorId || message.senderType !== SenderType.VISITOR) {
      throw new ForbiddenException('You can only change your own messages');
    }
    const opposite = actor.kind === 'operator' ? SenderType.VISITOR : SenderType.OPERATOR;
    const reply = await manager.getRepository(Message).createQueryBuilder('reply')
      .where('reply.conversation_id = :conversationId', { conversationId: message.conversationId })
      .andWhere('reply.sender_type = :senderType', { senderType: opposite })
      .andWhere('reply.created_at > :createdAt', { createdAt: message.createdAt })
      .getOne();
    if (reply) throw new ConflictException('This message has already been answered');
  }

  private async findMessage(id: string, manager = this.messageRepository.manager, includeLog = false): Promise<Message> {
    const qb = manager.getRepository(Message).createQueryBuilder('message').withDeleted().where('message.id = :id', { id });
    if (includeLog) qb.addSelect('message.messageLog');
    const message = await qb.getOne();
    if (!message) throw new NotFoundException(`Message with id ${id} not found`);
    return message;
  }

  private async lockConversation(manager: EntityManager, conversationId: string): Promise<Conversation> {
    const conversation = await manager.findOne(Conversation, { where: { id: conversationId }, lock: { mode: 'pessimistic_write' } });
    if (!conversation) throw new NotFoundException('Conversation not found');
    return conversation;
  }

  private async ensureReplyParticipation(
    manager: EntityManager,
    conversation: Conversation,
    userId: string,
  ): Promise<boolean> {
    const assignedNow = !conversation.assignedOperatorId;
    if (assignedNow) {
      conversation.assignedOperatorId = userId;
    }

    const role = conversation.assignedOperatorId === userId
      ? ConversationParticipantRoles.ASSIGNEE
      : ConversationParticipantRoles.PARTICIPANT;
    const active = await manager.findOne(ConversationParticipant, {
      where: {
        conversationId: conversation.id,
        userId,
        endedAt: IsNull(),
      },
      order: { startedAt: 'ASC' },
    });
    if (!active) {
      await manager.save(manager.create(ConversationParticipant, {
        conversationId: conversation.id,
        userId,
        role,
        startedAt: new Date(),
        endedAt: null,
      }));
    } else if (active.role !== role) {
      active.role = role;
      await manager.save(active);
    }
    return assignedNow;
  }

  private withoutMessageLog(message: Message): Message {
    const { messageLog: _messageLog, ...safeMessage } = message;
    return safeMessage as Message;
  }
}
