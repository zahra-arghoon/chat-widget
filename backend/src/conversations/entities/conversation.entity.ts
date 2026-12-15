import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  OneToMany,
  DeleteDateColumn,
} from 'typeorm';
import { Site } from '../../sites/entities/site.entity';
import { Visitor } from '../../visitors/entities/visitors.entity';
import { User } from '../../users/entities/user.entity';
import { Message } from './message.entity';
import { ConversationParticipant } from '../../conversation-participants/entities/conversation-participants.entity';
import { Files } from '../../files/entities/file.entity';
import {
  ConversationPriority,
  ConversationStatus,
} from '../enums/conversation.enum';
import { ConversationEvent } from './conversation-event.entity';
import { ConversationTag } from '../../tags/entities/conversation-tag.entity';

@Entity('conversations')
export class Conversation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  title: string;

  @Column({ name: 'site_id' })
  siteId: string;

  @Column({ name: 'visitor_id' })
  visitorId: string;

  @Column({ name: 'assigned_operator_id', nullable: true })
  assignedOperatorId: string | null;

  @Column({ type: 'text', default: ConversationStatus.OPEN })
  status: ConversationStatus;

  @Column({
    type: 'text',
    default: ConversationPriority.NORMAL,
  })
  priority: ConversationPriority;

  @Column({ name: 'admin_answered', default: false })
  adminAnswered: boolean;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @Column({ type: 'timestamp', name: 'closed_at', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Site, (site) => site.conversations, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_id' })
  site: Site;

  @ManyToOne(() => Visitor, (visitor) => visitor.conversations, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'visitor_id' })
  visitor: Visitor;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_operator_id' })
  assignedOperator: User;

  @OneToMany(() => Message, (message) => message.conversation)
  messages: Message[];

  @OneToMany(() => Files, (file) => file.conversation)
  files: Files[];

  @OneToMany(
    () => ConversationParticipant,
    (participant) => participant.conversation,
  )
  participants: ConversationParticipant[];

  @OneToMany(() => ConversationEvent, (event) => event.conversation)
  events: ConversationEvent[];

  @OneToMany(() => ConversationTag, (ct) => ct.conversation)
  conversationTags: ConversationTag[];
}
