#!/bin/bash

set -e

FILE="src/auth/dto/login.dto.ts"

cp "$FILE" "${FILE}.pre-validation-fix"

cat > "$FILE" <<'TS'
import {
  IsEmail,
  IsString,
  MinLength,
} from 'class-validator';

export class LoginDto {

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}
TS

echo "✅ LoginDto validation fixed"

