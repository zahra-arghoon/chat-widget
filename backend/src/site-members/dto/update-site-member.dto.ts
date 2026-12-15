import { IsEnum } from 'class-validator';
import { SiteMemberRole } from '../enums/site-member.enum';

export class UpdateSiteMemberDto {
  @IsEnum(SiteMemberRole)
  role: SiteMemberRole;
}
