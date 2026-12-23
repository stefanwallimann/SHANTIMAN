import { IsString, MaxLength, MinLength, Matches } from 'class-validator';

export class CreateCourseMessageDto {
  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: "Content must not be blank" })
  @MaxLength(150)
  subject!: string;

  @IsString()
  @MinLength(1)
  @Matches(/\S/, { message: "Content must not be blank" })
  @MaxLength(5000)
  body!: string;
}
