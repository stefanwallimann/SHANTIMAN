import {
  IsEmail,
  IsNotEmpty,
  ValidateIf,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdateTenantDto {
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
