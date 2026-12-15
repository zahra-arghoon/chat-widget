import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  JoinColumn,
  Unique,
  DeleteDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Site } from '../../sites/entities/site.entity';
import { SiteMemberRole } from '../enums/site-member.enum';
import { OperatorStatus } from '../../operator-status/entities/operator-status.entity';

@Entity('site_members')
@Unique(['userId', 'siteId'])
export class SiteMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId: string;

  @Column({ type: 'uuid', name: 'site_id' })
  siteId: string;

  @Column({
    type: 'text',
    default: SiteMemberRole.OPERATOR,
  })
  role: SiteMemberRole;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => User, (user) => user.siteMembers, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Site, (site) => site.members, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_id' })
  site: Site;

  @OneToOne(() => OperatorStatus, (status) => status.siteMember)
  operatorStatus: OperatorStatus;
}
