import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  DeleteDateColumn,
  Unique,
} from 'typeorm';
import { Site } from '../../sites/entities/site.entity';
import { ConversationTag } from './conversation-tag.entity';
import { OneToMany } from 'typeorm';

@Entity('tags')
@Unique(['siteId', 'name'])
export class Tag {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'site_id' })
  siteId: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  color: string;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => Site, (site) => site.tags, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_id' })
  site: Site;

  @OneToMany(() => ConversationTag, (ct) => ct.tag)
  conversationTags: ConversationTag[];
}
