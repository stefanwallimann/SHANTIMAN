import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

const Trim = () => Transform(({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value);

export class RegisterDto {
  @Trim() @IsEmail() @MaxLength(255)
  email!: string;

  @Trim() @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @Trim() @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;

  @IsString() @MinLength(12) @MaxLength(128)
  password!: string;
}
