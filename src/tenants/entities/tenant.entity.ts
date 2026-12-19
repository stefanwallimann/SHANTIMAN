import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('tenants')
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'slug',
    unique: true,
  })
  slug!: string;

  @Column({
    name: 'name',
  })
  name!: string;

  @Column({
    name: 'timezone',
    default: 'Europe/Zurich',
  })
  timezone!: string;

  @Column({
    name: 'email',
    nullable: true,
  })
  email?: string;

  @Column({
    name: 'phone',
    nullable: true,
  })
  phone?: string;

  @Column({
    name: 'website',
    nullable: true,
  })
  website?: string;

  @Column({
    name: 'street',
    nullable: true,
  })
  street?: string;

  @Column({
    name: 'zip_code',
    nullable: true,
  })
  zipCode?: string;

  @Column({
    name: 'city',
    nullable: true,
  })
  city?: string;

  @Column({
    name: 'country',
    nullable: true,
  })
  country?: string;

  @Column({
    name: 'logo_url',
    nullable: true,
    type: 'text',
  })
  logoUrl?: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'active_participants_count', type: 'integer', nullable: true })
  activeParticipantsCount!: number | null;

  @Column({ name: 'active_trainers_count', type: 'integer', nullable: true })
  activeTrainersCount!: number | null;

  @Column({ name: 'health_insurance_recognized', type: 'boolean', nullable: true })
  healthInsuranceRecognized!: boolean | null;

  @Column({ name: 'health_insurance_details', type: 'text', nullable: true })
  healthInsuranceDetails!: string | null;

  @Column({ name: 'google_maps_url', type: 'text', nullable: true })
  googleMapsUrl!: string | null;


  @Column({
    name: 'onboarding_status',
    type: 'varchar',
    length: 32,
    default: 'INVITED',
  })
  onboardingStatus!: string;

  @Column({
    name: 'is_active',
    default: false,
  })
  isActive!: boolean;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @UpdateDateColumn({
    name: 'updated_at',
  })
  updatedAt!: Date;
}
