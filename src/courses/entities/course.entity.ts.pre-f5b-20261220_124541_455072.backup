import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'tenant_id',
    type: 'uuid',
  })
  tenantId!: string;

  @Column({
    name: 'title',
    length: 255,
  })
  title!: string;

  @Column({
    name: 'description',
    type: 'text',
    nullable: true,
  })
  description?: string;

  @Column({
    name: 'duration_minutes',
    default: 60,
  })
  durationMinutes!: number;

  @Column({
    name: 'max_participants',
    default: 20,
  })
  maxParticipants!: number;

  @Column({
    name: 'level',
    default: 'ALL_LEVELS',
  })
  level!: string;

  @Column({
    name: 'color',
    nullable: true,
    length: 20,
  })
  color?: string;

  @Column({
    name: 'is_active',
    default: true,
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
