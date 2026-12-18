import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateTenantInvitationDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/, {
    message: 'Studio name cannot be blank',
  })
  @MaxLength(255)
  studioName!: string;

  @IsString()
  @IsNotEmpty()
  @IsEmail()
  @MaxLength(255)
  ownerEmail!: string;
}
