import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tenant_settings')
export class TenantSettings {
  @PrimaryColumn({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'default_language',
    default: 'de',
  })
  defaultLanguage!: string;

  @Column({
    name: 'booking_window_days',
    default: 30,
  })
  bookingWindowDays!: number;

  @Column({
    name: 'cancellation_hours',
    default: 24,
  })
  cancellationHours!: number;

  @Column({
    name: 'waitlist_enabled',
    default: true,
  })
  waitlistEnabled!: boolean;

  @Column({
    name: 'public_registration',
    default: true,
  })
  publicRegistration!: boolean;

  @Column({
    name: 'default_max_participants',
    default: 20,
  })
  defaultMaxParticipants!: number;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
