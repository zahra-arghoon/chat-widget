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
  Index,
  Unique,
} from 'typeorm';
import { Site } from '../../sites/entities/site.entity';
import { VisitorSession } from '../../visitor-sessions/entities/visitor-session.entity';
import { Conversation } from '../../conversations/entities/conversation.entity';

@Entity('visitors')
@Unique(['siteId', 'publicId'])
export class Visitor {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'site_id' })
  siteId: string;

  @Column({ name: 'public_id' })
  @Index()
  publicId: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  email: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ type: 'timestamp', name: 'first_seen_at', nullable: true })
  firstSeenAt: Date | null;

  @Column({ type: 'timestamp', name: 'last_seen_at', nullable: true })
  lastSeenAt: Date | null;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Site, (site) => site.visitors, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_id' })
  site: Site;

  @OneToMany(() => VisitorSession, (session) => session.visitor)
  sessions: VisitorSession[];

  @OneToMany(() => Conversation, (conversation) => conversation.visitor)
  conversations: Conversation[];
}
