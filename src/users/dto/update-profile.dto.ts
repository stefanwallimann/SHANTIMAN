import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100)
  firstName?: string;

  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100)
  lastName?: string;

  @IsOptional() @IsString() @IsIn(['de', 'en', 'fr', 'it'])
  language?: string;
}
