import {
  IsInt,
  IsString,
} from 'class-validator';

export class AdjustMembershipCreditsDto {

  @IsInt()
  creditsChange!: number;

  @IsString()
  reason!: string;
}
