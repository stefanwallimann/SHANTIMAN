import {
  IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength,
} from 'class-validator';

import {
  ContactDetailsDto, Trim, TrimToNull,
} from '../../users/dto/contact-details.dto.js';

/** The complete record of a person without login. */
export class StudioPersonDto extends ContactDetailsDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  firstName!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  lastName!: string;

  @Trim() @IsEmail() @MaxLength(255)
  email!: string;

  @TrimToNull() @IsOptional() @IsString() @MaxLength(2000)
  remarks?: string | null;
}

export class RemarksDto {
  @TrimToNull() @IsOptional() @IsString() @MaxLength(2000)
  remarks?: string | null;
}
