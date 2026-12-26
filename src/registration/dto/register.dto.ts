import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

import { ContactDetailsDto, Trim } from '../../users/dto/contact-details.dto.js';

export class RegisterDto extends ContactDetailsDto {
  @Trim() @IsEmail() @MaxLength(255)
  email!: string;

  @Trim() @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @Trim() @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;

  @IsString() @MinLength(12) @MaxLength(128)
  password!: string;
}
