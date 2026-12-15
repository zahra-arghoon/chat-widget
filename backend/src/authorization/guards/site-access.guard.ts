import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthorizationService } from '../authorization.service';
import { SiteMemberRole } from '../../site-members/enums/site-member.enum';

export const SITE_ID_PARAM_KEY = 'siteIdParam';
export const REQUIRE_SITE_ADMIN_KEY = 'requireSiteAdmin';

export const SiteIdParam = (param = 'siteId') =>
  SetMetadata(SITE_ID_PARAM_KEY, param);

export const RequireSiteAdmin = () => SetMetadata(REQUIRE_SITE_ADMIN_KEY, true);

@Injectable()
export class SiteAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user?.id) {
      return false;
    }

    const paramName =
      this.reflector.getAllAndOverride<string>(SITE_ID_PARAM_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || 'siteId';

    const siteId =
      request.params?.[paramName] ||
      request.body?.siteId ||
      request.query?.siteId;

    if (!siteId) {
      return false;
    }

    const requireAdmin = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_SITE_ADMIN_KEY,
      [context.getHandler(), context.getClass()],
    );

    const access = requireAdmin
      ? await this.authorizationService.assertCanManageMembers(user.id, siteId)
      : await this.authorizationService.assertCanAccessSite(user.id, siteId);

    request.siteAccess = access;
    request.siteId = siteId;
    return true;
  }
}

export const SITE_ROLES_KEY = 'siteRoles';
export const SiteRoles = (...roles: SiteMemberRole[]) =>
  SetMetadata(SITE_ROLES_KEY, roles);
