import { IsBoolean } from 'class-validator';

export class UpdatePlatformSettingsDto {
  @IsBoolean()
  studioRegistrationEnabled!: boolean;
}
