import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SiteMembersService } from './site-members.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { CreateSiteMemberDto } from './dto/create-site-member.dto';
import { UpdateSiteMemberDto } from './dto/update-site-member.dto';
import { RemoveMemberDto } from './dto/remove-member.dto';

@Controller('sites/:siteId')
@UseGuards(JwtAuthGuard)
export class SiteMembersController {
  constructor(private readonly siteMembersService: SiteMembersService) {}

  @Post('members')
  addMember(
    @Param('siteId') siteId: string,
    @Body() dto: CreateSiteMemberDto,
    @CurrentUser() user: User,
  ) {
    return this.siteMembersService.addMember(siteId, dto, user.id);
  }

  @Get('members')
  listMembers(@Param('siteId') siteId: string, @CurrentUser() user: User) {
    return this.siteMembersService.listMembers(siteId, user.id);
  }

  @Post('invites/:inviteId/resend')
  resendInvite(
    @Param('siteId') siteId: string,
    @Param('inviteId') inviteId: string,
    @CurrentUser() user: User,
  ) {
    return this.siteMembersService.resendInvite(siteId, inviteId, user.id);
  }

  @Delete('invites/:inviteId')
  revokeInvite(
    @Param('siteId') siteId: string,
    @Param('inviteId') inviteId: string,
    @CurrentUser() user: User,
  ) {
    return this.siteMembersService.revokeInvite(siteId, inviteId, user.id);
  }

  @Patch('members/:memberId')
  updateRole(
    @Param('siteId') siteId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateSiteMemberDto,
    @CurrentUser() user: User,
  ) {
    return this.siteMembersService.updateRole(
      siteId,
      memberId,
      dto.role,
      user.id,
    );
  }

  @Delete('members/:memberId')
  removeMember(
    @Param('siteId') siteId: string,
    @Param('memberId') memberId: string,
    @Body() dto: RemoveMemberDto,
    @CurrentUser() user: User,
  ) {
    return this.siteMembersService.removeMember(
      siteId,
      memberId,
      user.id,
      dto.reassignToUserId,
    );
  }
}
