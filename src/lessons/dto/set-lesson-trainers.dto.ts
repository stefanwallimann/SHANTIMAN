import {
  ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID,
} from 'class-validator';

export class SetLessonTrainersDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @ArrayMaxSize(500)
  @IsUUID(undefined, { each: true })
  lessonIds!: string[];

  @IsArray()
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  userIds!: string[];
}
