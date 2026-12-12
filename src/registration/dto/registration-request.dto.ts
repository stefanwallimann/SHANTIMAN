import {
  IsEmail,
  IsString,
  IsUUID,
  IsBoolean,
} from 'class-validator';

export class RegistrationRequestDto {

  @IsEmail()
  email!: string;

  @IsString()
  @IsUUID()
  tenantId!: string;

  @IsBoolean()
  acceptedTerms!: boolean;

  @IsBoolean()
  acceptedPrivacyPolicy!: boolean;
}
