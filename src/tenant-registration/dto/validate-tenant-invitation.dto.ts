import { IsString, Matches } from 'class-validator';

export class ValidateTenantInvitationDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{32,512}$/, { message: 'Ungueltiges Einladungsformat' })
  token!: string;
}
