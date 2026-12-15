import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { User } from '../../users/entities/user.entity';
import {
  ConversationJoinRequestStatus,
  ConversationJoinRequestType,
} from '../enums/conversation-join-request.enum';

@Entity('conversation_join_requests')
export class ConversationJoinRequest {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'conversation_id' }) conversationId: string;
  @Column({ name: 'requester_user_id' }) requesterUserId: string;
  @Column({ type: 'text' }) type: ConversationJoinRequestType;
  @Column({ type: 'text', default: ConversationJoinRequestStatus.PENDING })
  status: ConversationJoinRequestStatus;
  @Column({ name: 'resolved_by_user_id', nullable: true }) resolvedByUserId:
    | string
    | null;
  @Column({ name: 'resolved_at', type: 'timestamp', nullable: true })
  resolvedAt: Date | null;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @ManyToOne(() => Conversation, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation;
  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'requester_user_id' })
  requester: User;
  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'resolved_by_user_id' })
  resolvedBy: User;
}
