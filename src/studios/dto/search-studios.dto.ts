import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchStudiosDto {
  @IsOptional() @IsString() @MaxLength(100)
  search?: string;
}
