import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CompleteTenantRegistrationDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{32,512}$/)
  token!: string;

  @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;

  @IsString() @MinLength(12) @MaxLength(128)
  password!: string;

  @IsString() @MinLength(12) @MaxLength(128)
  passwordConfirmation!: string;

  // Email address of invitee is determined solely from the invitation, not supplied here.
  @IsEmail() @MaxLength(255)
  studioEmail!: string;

  @IsString() @MinLength(1) @MaxLength(255)
  street!: string;

  @IsString() @MinLength(1) @MaxLength(30)
  zipCode!: string;

  @IsString() @MinLength(1) @MaxLength(150)
  city!: string;

  @IsString() @MinLength(2) @MaxLength(100)
  country!: string;

  @IsString() @MinLength(1) @MaxLength(50)
  phone!: string;

  @IsOptional() @IsString() @MaxLength(255)
  website?: string;
}
