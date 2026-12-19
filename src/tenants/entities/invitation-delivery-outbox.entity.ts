import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
@Entity('invitation_delivery_outbox')
export class InvitationDeliveryOutbox {
 @PrimaryGeneratedColumn('uuid') id!: string;
 @Column({name:'tenant_id',type:'uuid'}) tenantId!: string;
 @Column({name:'invitation_id',type:'uuid',nullable:true}) invitationId!: string | null;
 @Column({name:'delivery_type',length:32}) deliveryType!: string;
 @Column({name:'recipient_email',length:255}) recipientEmail!: string;
 @Column({type:'text'}) ciphertext!: string;
 @Column({length:24}) iv!: string;
 @Column({name:'auth_tag',length:32}) authTag!: string;
 @Column({name:'key_version',length:32}) keyVersion!: string;
 @Column({length:32,default:'PENDING'}) status!: string;
 @Column({default:0}) attempts!: number;
 @Column({name:'next_attempt_at',type:'timestamptz',default:()=> 'now()'}) nextAttemptAt!: Date;
 @Column({
   name: 'authorized_at',
   type: 'timestamptz',
   nullable: true,
 })
 authorizedAt!: Date | null;

 @Column({
   name: 'authorization_attempt',
   type: 'integer',
   nullable: true,
 })
 authorizationAttempt!: number | null;

 @Column({name:'sent_at',type:'timestamptz',nullable:true}) sentAt!: Date | null;
 @CreateDateColumn({name:'created_at',type:'timestamptz'}) createdAt!: Date;
 @UpdateDateColumn({name:'updated_at',type:'timestamptz'}) updatedAt!: Date;
}
