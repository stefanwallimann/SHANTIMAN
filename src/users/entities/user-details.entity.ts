import {
  Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn,
} from 'typeorm';

/**
 * Contact and insurance details of an account, maintained by the user and
 * valid in all studios. Besides the user only owners of studios where the
 * user is an active member may see them. Missing for accounts from before
 * migration 048 until the user completes the profile.
 */
@Entity('user_details')
export class UserDetails {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({ length: 30 })
  phone!: string;

  @Column({ length: 255 })
  street!: string;

  @Column({ name: 'zip_code', length: 10 })
  zipCode!: string;

  @Column({ length: 100 })
  city!: string;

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
