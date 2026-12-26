import {
  Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn,
} from 'typeorm';

/**
 * Details of a person without login, whom one studio administers. The name is
 * in the user (`managedByTenantId`), so that enrollments and attendance treat
 * everybody alike. Contains insurance data: only for owners.
 */
@Entity('studio_persons')
export class StudioPerson {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  /** Contact address, not a login. Several people may share one. */
  @Column({ length: 255 })
  email!: string;

  @Column({ length: 30 })
  phone!: string;

  @Column({ length: 255 })
  street!: string;

  @Column({ name: 'zip_code', length: 10 })
  zipCode!: string;

  @Column({ length: 100 })
  city!: string;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  remarks!: string | null;

  /** 13 digits without dots. */
  @Column({ name: 'ahv_number', type: 'char', length: 13, nullable: true })
  ahvNumber!: string | null;

  @Column({
    name: 'health_insurer', type: 'varchar', length: 150, nullable: true,
  })
  healthInsurer!: string | null;

  @Column({
    name: 'insurance_number', type: 'varchar', length: 50, nullable: true,
  })
  insuranceNumber!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
