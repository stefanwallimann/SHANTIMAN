import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { ContactDetailsDto, Trim } from './contact-details.dto.js';

/** The complete profile; the email address is the login and stays unchanged. */
export class UpdateProfileDto extends ContactDetailsDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  firstName!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  lastName!: string;

  @IsOptional() @IsString() @IsIn(['de', 'en', 'fr', 'it'])
  language?: string;
}
