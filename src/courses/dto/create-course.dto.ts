import { ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export const COURSE_CONTENTS = ['PILATES','YOGA','YOGILATES','MEDITATION','SINGING_BOWLS','RHYTHMIC_MOVEMENT','OTHER'] as const;
export const PARTICIPANT_FOCUS = ['EVERYONE','TEENAGERS','ADULTS','SENIORS'] as const;
export const COURSE_TYPES = ['UNLIMITED','LIMITED','SINGLE','RECURRING'] as const;

export class CreateCourseDto {
 @IsString() @IsNotEmpty() @MaxLength(128)
 title!: string;
 @IsString() @IsNotEmpty() @MaxLength(3000)
 description!: string;
 @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(COURSE_CONTENTS,{each:true})
 courseContents!: string[];
 @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsIn(PARTICIPANT_FOCUS,{each:true})
 participantFocus!: string[];
 @IsString() @IsIn(COURSE_TYPES)
 courseType!: string;
 @IsBoolean()
 isPublished!: boolean;
}
