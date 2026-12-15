import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OperatorStatusService } from './operator-status.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { Status } from './enums/operator-status.enum';
import { IsEnum, IsUUID } from 'class-validator';

class UpdateStatusDto {
  @IsUUID()
  siteId: string;

  @IsEnum(Status)
  status: Status;
}

@Controller('operator-status')
@UseGuards(JwtAuthGuard)
export class OperatorStatusController {
  constructor(private readonly operatorStatusService: OperatorStatusService) {}

  @Put('me')
  upsert(@CurrentUser() user: User, @Body() dto: UpdateStatusDto) {
    return this.operatorStatusService.upsert(user.id, dto.siteId, dto.status);
  }

  @Get('me')
  me(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.operatorStatusService.findForUserAtSite(user.id, siteId);
  }

  @Get()
  list(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.operatorStatusService.listForSite(siteId, user.id);
  }

  @Get(':memberId')
  findOne(@Param('memberId') memberId: string, @CurrentUser() user: User) {
    return this.operatorStatusService.findByMemberForUser(memberId, user.id);
  }
}
