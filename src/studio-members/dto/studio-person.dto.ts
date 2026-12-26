import { Transform } from 'class-transformer';
import {
  IsEAN, IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength,
} from 'class-validator';

const Trim = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value);

/** An empty text means "not given". */
const TrimToNull = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value);

/** The complete record: an optional field that is missing is cleared. */
export class StudioPersonDto {
  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  firstName!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  lastName!: string;

  @Trim() @IsEmail() @MaxLength(255)
  email!: string;

  @Trim() @IsString() @Matches(/^[+0-9 ()/.-]{6,30}$/)
  phone!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(255)
  street!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(10)
  zipCode!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  city!: string;

  @TrimToNull() @IsOptional() @IsString() @MaxLength(2000)
  remarks?: string | null;

  /** With or without dots; an AHV number has the check digit of an EAN-13. */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/[.\s]/g, '') || null : value)
  @IsOptional() @Matches(/^756\d{10}$/) @IsEAN()
  ahvNumber?: string | null;

  @TrimToNull() @IsOptional() @IsString() @MaxLength(150)
  healthInsurer?: string | null;

  @TrimToNull() @IsOptional() @IsString() @MaxLength(50)
  insuranceNumber?: string | null;
}
