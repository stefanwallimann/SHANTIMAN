import {
  Entity,
  PrimaryColumn,
  Column,
} from 'typeorm';

@Entity('user_security')
export class UserSecurity {
  @PrimaryColumn('uuid')
  userId!: string;

  @Column({ default: false })
  twoFactorEnabled!: boolean;

  @Column({
    type: 'text',
    nullable: true,
  })
  twoFactorSecret?: string;

  @Column({ default: 0 })
  failedLoginAttempts!: number;

  @Column({
    type: 'timestamp',
    nullable: true,
  })
  lockedUntil?: Date;

  @Column({
    type: 'timestamp',
    nullable: true,
  })
  passwordChangedAt?: Date;
}
