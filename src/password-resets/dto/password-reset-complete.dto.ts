import {
  IsString,
  MinLength,
} from 'class-validator';

export class PasswordResetCompleteDto {

  @IsString()
  token!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}
