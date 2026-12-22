import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
} from 'typeorm';

@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    unique: true,
  })
  name: string;

  @Column({
    nullable: true,
    type: 'text',
  })
  description?: string;

  @Column({
    name: 'is_studio_delegable',
    type: 'boolean',
    default: false,
  })
  isStudioDelegable: boolean;
}
