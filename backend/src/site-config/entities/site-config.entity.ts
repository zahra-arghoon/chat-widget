import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { Site } from '../../sites/entities/site.entity';

@Entity('site_configs')
export class SiteConfig {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', name: 'site_id', unique: true })
  siteId: string;

  @Column({ name: 'welcome_message', default: '' })
  welcomeMessage: string;

  @Column({ type: 'boolean', name: 'prechat_enabled', default: false })
  prechatEnabled: boolean;

  @Column({ name: 'required_visitor_fields', type: 'jsonb', default: [] })
  requiredVisitorFields: string[];

  @Column({ default: '#4F46E5' })
  color: string;

  @Column({ name: 'auto_open_delay', default: 0 })
  autoOpenDelay: number;

  @Column({ name: 'wait_threshold_seconds', default: 900 })
  waitThresholdSeconds: number;

  @Column({ name: 'widget_settings', type: 'jsonb', default: {} })
  widgetSettings: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => Site, (site) => site.config, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'site_id' })
  site: Site;
}
