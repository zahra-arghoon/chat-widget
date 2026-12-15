import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VisitorsService } from './visitors.service';
import { VisitorsController } from './visitors.controller';
import { Visitor } from './entities/visitors.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-session.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Visitor]),
    AuthorizationModule,
    VisitorSessionsModule,
  ],
  controllers: [VisitorsController],
  providers: [VisitorsService],
  exports: [VisitorsService],
})
export class VisitorsModule {}
