import { IsOptional, IsString, MaxLength, MinLength, Matches } from 'class-validator';

export class UpdateCourseMessageDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: "Content must not be blank" })
  @MaxLength(150)
  subject?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: "Content must not be blank" })
  @MaxLength(5000)
  body?: string;
}
