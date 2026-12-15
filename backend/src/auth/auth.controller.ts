import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthService } from './user-auth.service';
import { LoginDto } from './dto/login.dto';
import { CompleteInviteDto } from './dto/complete-invite.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { IsNull } from 'typeorm';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
  ) {}

  @Post('complete-invite')
  completeInvite(@Body() dto: CompleteInviteDto) {
    return this.authService.completeInvite(dto);
  }

  @Get('invites/validate')
  validateInvite(@Query('token') token: string) {
    return this.authService.validateInvite(token);
  }

  @UseGuards(JwtAuthGuard)
  @Post('accept-invite')
  acceptInvite(@CurrentUser() user: User, @Body() dto: AcceptInviteDto) {
    return this.authService.acceptInvite(user, dto.token);
  }

  @Post('login')
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto);
  }

  @Post('logout')
  logout(@Body() dto: LogoutDto) {
    return this.authService.logout(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(@CurrentUser() user: User, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user, dto);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: User) {
    const memberships = await this.siteMemberRepository.find({
      where: { userId: user.id, deletedAt: IsNull() },
      relations: ['site'],
    });

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      avatar: user.avatar,
      sites: memberships.map((m) => ({
        siteId: m.siteId,
        role: m.role,
        siteName: m.site?.name,
      })),
    };
  }
}
