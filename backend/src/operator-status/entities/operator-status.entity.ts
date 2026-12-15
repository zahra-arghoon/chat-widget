import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { SiteMember } from '../../site-members/entities/site-members.entity';
import { Status } from '../enums/operator-status.enum';

@Entity('operator_status')
export class OperatorStatus {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'site_member_id', unique: true })
  siteMemberId: string;

  @Column({ type: 'text', default: Status.OFFLINE })
  status: Status;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => SiteMember, (member) => member.operatorStatus, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_member_id' })
  siteMember: SiteMember;
}
