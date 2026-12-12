import {
  IsString,
  MinLength,
} from 'class-validator';

export class RegistrationCompleteDto {

  @IsString()
  token!: string;

  @IsString()
  @MinLength(1)
  firstName!: string;

  @IsString()
  @MinLength(1)
  lastName!: string;

  @IsString()
  @MinLength(12)
  password!: string;
}
