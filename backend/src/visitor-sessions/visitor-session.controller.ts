import { Controller, Get, Headers, Post } from '@nestjs/common';
import { VisitorSessionsService } from './visitor-session.service';

@Controller('visitor-sessions')
export class VisitorSessionsController {
  constructor(private readonly sessionsService: VisitorSessionsService) {}

  @Get('current')
  findCurrent(@Headers('x-visitor-session-token') sessionToken: string) {
    return this.sessionsService.findActiveByToken(sessionToken);
  }

  @Post('end')
  endSession(@Headers('x-visitor-session-token') sessionToken: string) {
    return this.sessionsService.endSession(sessionToken);
  }
}
