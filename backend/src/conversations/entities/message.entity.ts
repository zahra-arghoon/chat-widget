import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { Files } from '../../files/entities/file.entity';
import { MessageStatus, SenderType } from '../enums/message.enum';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'conversation_id' })
  conversationId: string;

  @Column({ name: 'sender_id', nullable: true, default: null })
  senderId: string | null;

  @Column({ name: 'reply_to_id', nullable: true, default: null })
  replyToId: string | null;

  @Column({ type: 'text', name: 'sender_type', default: SenderType.VISITOR })
  senderType: SenderType;

  @Column({ nullable: true })
  text: string;

  @Column({ name: 'file_id', nullable: true })
  fileId: string | null;

  @Column({ type: 'text', default: MessageStatus.SENT })
  status: MessageStatus;

  @Column({ name: 'edited_at', type: 'timestamp', nullable: true })
  editedAt: Date | null;

  @Column({ name: 'read_at', type: 'timestamp', nullable: true })
  readAt: Date | null;

  @Column({ name: 'message_log', type: 'jsonb', default: () => "'[]'::jsonb", select: false })
  messageLog: Array<Record<string, unknown>>;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Conversation, (conversation) => conversation.messages, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation;

  @ManyToOne(() => Files, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'file_id' })
  file: Files;

  @ManyToOne(() => Message, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'reply_to_id' })
  replyTo: Message;
}
