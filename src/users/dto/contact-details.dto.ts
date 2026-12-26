import { Transform } from 'class-transformer';
import {
  IsEAN, IsNotEmpty, IsOptional, IsString, Matches, MaxLength,
} from 'class-validator';

export const Trim = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value);

/** An empty text means "not given". */
export const TrimToNull = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value);

/**
 * The same details for everybody: at registration, in the profile and for
 * people without login. An optional field that is missing is cleared.
 */
export class ContactDetailsDto {
  @Trim() @IsString() @Matches(/^[+0-9 ()/.-]{6,30}$/)
  phone!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(255)
  street!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(10)
  zipCode!: string;

  @Trim() @IsString() @IsNotEmpty() @MaxLength(100)
  city!: string;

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

type Details = { [Key in keyof ContactDetailsDto]-?: ContactDetailsDto[Key] | null };

/** Only these fields, with null for everything that is not given. */
export const contactDetails = (from?: Partial<Details> | null) => ({
  phone: from?.phone ?? null,
  street: from?.street ?? null,
  zipCode: from?.zipCode ?? null,
  city: from?.city ?? null,
  ahvNumber: from?.ahvNumber ?? null,
  healthInsurer: from?.healthInsurer ?? null,
  insuranceNumber: from?.insuranceNumber ?? null,
});
