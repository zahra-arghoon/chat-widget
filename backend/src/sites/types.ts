import { SiteMemberRole } from 'src/site-members/enums/site-member.enum';

export type UserSite = {
  id: string;
  name: string;
  color: string;
  role: SiteMemberRole;
};
export type SiteNames = {
  id: string;
  name: string;
};
