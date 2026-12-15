import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Visitor } from '../../visitors/entities/visitors.entity';

@Entity('visitor_sessions')
export class VisitorSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'visitor_id' })
  visitorId: string;

  @Column({ name: 'session_token_hash', unique: true, select: false })
  sessionTokenHash: string;

  @Column({ name: 'user_agent', nullable: true })
  userAgent: string;

  @Column({ nullable: true })
  ip: string;

  @Column({ nullable: true })
  country: string;

  @Column({ nullable: true })
  device: string;

  @Column({ nullable: true })
  browser: string;

  @Column({ nullable: true })
  os: string;

  @Column({ name: 'socket_connection_id', nullable: true })
  socketConnectionId: string;

  @Column({ type: 'timestamp', name: 'ended_at', nullable: true })
  endedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => Visitor, (visitor) => visitor.sessions, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'visitor_id' })
  visitor: Visitor;
}
