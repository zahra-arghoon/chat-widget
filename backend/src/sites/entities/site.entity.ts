import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { Visitor } from '../../visitors/entities/visitors.entity';
import { Conversation } from '../../conversations/entities/conversation.entity';
import { SiteMember } from '../../site-members/entities/site-members.entity';
import { User } from '../../users/entities/user.entity';
import { SiteConfig } from '../../site-config/entities/site-config.entity';
import { Tag } from '../../tags/entities/tag.entity';

@Entity('sites')
export class Site {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'owner_id' })
  ownerId: string;

  @Column({ nullable: true })
  name: string;

  @Column({ unique: true })
  @Index()
  domain: string;

  @Column({ name: 'site_key', unique: true })
  @Index()
  siteKey: string;

  @Column({ name: 'api_key', unique: true })
  @Index()
  apiKey: string;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.ownedSites, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @OneToMany(() => SiteMember, (member) => member.site)
  members: SiteMember[];

  @OneToMany(() => Visitor, (visitor) => visitor.site)
  visitors: Visitor[];

  @OneToMany(() => Conversation, (conversation) => conversation.site)
  conversations: Conversation[];

  @OneToOne(() => SiteConfig, (config) => config.site)
  config: SiteConfig;

  @OneToMany(() => Tag, (tag) => tag.site)
  tags: Tag[];
}
