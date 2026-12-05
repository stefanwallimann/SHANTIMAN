import {
  Entity,
  PrimaryColumn,
  Column,
} from 'typeorm';

@Entity('user_profiles')
export class UserProfile {
  @PrimaryColumn('uuid')
  userId!: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({
    type: 'date',
    nullable: true,
  })
  birthDate?: Date;

  @Column({
    nullable: true,
    length: 20,
  })
  gender?: string;

  @Column({
    nullable: true,
  })
  profileImageUrl?: string;

  @Column({
    type: 'text',
    nullable: true,
  })
  bio?: string;
}
