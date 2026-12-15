import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { VisitorsService } from './visitors.service';
import { UpdateVisitorDto } from './dto/update-visitors.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';

@Controller('visitors')
@UseGuards(JwtAuthGuard)
export class VisitorsController {
  constructor(
    private readonly visitorsService: VisitorsService,
    private readonly visitorSessionsService: VisitorSessionsService,
  ) {}

  @Get()
  findAll(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.visitorsService.findAllForSite(siteId, user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.visitorsService.findOne(id, user.id);
  }

  @Get(':id/sessions')
  async findSessions(@Param('id') id: string, @CurrentUser() user: User) {
    const visitor = await this.visitorsService.findOne(id, user.id);
    return this.visitorSessionsService.findForVisitor(visitor.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateVisitorDto,
    @CurrentUser() user: User,
  ) {
    return this.visitorsService.update(id, dto, user.id);
  }
}
