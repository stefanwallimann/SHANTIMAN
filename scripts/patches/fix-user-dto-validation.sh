#!/bin/bash

set -e

cat > src/users/dto/create-user.dto.ts <<'TS'
import {
  IsEmail,
  IsString,
  MinLength,
} from 'class-validator';

export class CreateUserDto {

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  firstName!: string;

  @IsString()
  lastName!: string;
}
TS

echo "✅ CreateUserDto validation fixed"
