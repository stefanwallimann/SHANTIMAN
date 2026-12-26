import { Transform } from 'class-transformer';
import {
  IsEmail, IsNotEmpty, IsOptional, IsString, IsUrl, Matches, MaxLength,
  MinLength,
} from 'class-validator';

const Trim = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value);

/** The lengths are those of the columns in tenants. */
export class RegisterStudioDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(255)
  name!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(255)
  street!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(20)
  zipCode!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  city!: string;

  @Trim() @IsString() @MinLength(2) @MaxLength(100)
  country!: string;

  @Trim() @IsString() @Matches(/^[+0-9 ()/.-]{6,30}$/)
  phone!: string;

  @Trim() @IsEmail() @MaxLength(255)
  email!: string;

  /** An empty text means "not given". */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value)
  @IsOptional() @IsUrl() @MaxLength(255)
  website?: string | null;
}
