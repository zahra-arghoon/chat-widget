import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { SiteMemberRole } from '../enums/site-member.enum';

export class CreateSiteMemberDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsEnum(SiteMemberRole)
  role?: SiteMemberRole;
}
