import {
  Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn,
} from 'typeorm';

/**
 * What the owners of one studio record about a member: everything for people
 * without login (`managedByTenantId`), only the internal remarks for members
 * with a login, whose details are in `UserDetails`. The name is always in the
 * user, so that enrollments and attendance treat everybody alike. Contains
 * insurance data: only for owners.
 */
@Entity('studio_persons')
export class StudioPerson {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @PrimaryColumn({ name: 'tenant_id', type: 'uuid' })
  tenantId!: string;

  /**
   * Contact address of a person without login; several people may share one.
   * Null for members with a login: theirs is in the user.
   */
  @Column({ type: 'varchar', length: 255, nullable: true })
  email!: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  street!: string | null;

  @Column({ name: 'zip_code', type: 'varchar', length: 10, nullable: true })
  zipCode!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city!: string | null;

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
