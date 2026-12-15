import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Conversation } from '../../conversations/entities/conversation.entity';
import { Tag } from './tag.entity';

@Entity('conversation_tags')
@Unique(['conversationId', 'tagId'])
export class ConversationTag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'conversation_id' })
  conversationId: string;

  @Column({ name: 'tag_id' })
  tagId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(
    () => Conversation,
    (conversation) => conversation.conversationTags,
    {
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation;

  @ManyToOne(() => Tag, (tag) => tag.conversationTags, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'tag_id' })
  tag: Tag;
}
