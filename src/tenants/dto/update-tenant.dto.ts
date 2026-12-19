import {
  IsInt,
  Min,
  IsBoolean,
  IsEmail,
  IsNotEmpty,
  ValidateIf,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdateTenantDto {
  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsInt()
  @Min(0)
  activeParticipantsCount?: number | null;

  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsInt()
  @Min(0)
  activeTrainersCount?: number | null;

  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsBoolean()
  healthInsuranceRecognized?: boolean | null;

  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(1000)
  healthInsuranceDetails?: string | null;

  @ValidateIf((_, v) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(2048)
  googleMapsUrl?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  email?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(255)
  phone?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUrl({ require_tld: true })
  website?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  street?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  zipCode?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  city?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  country?: string;
}
