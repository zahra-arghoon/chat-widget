import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VisitorSession } from './entities/visitor-session.entity';
import { VisitorSessionsService } from './visitor-session.service';
import { VisitorSessionsController } from './visitor-session.controller';

@Module({
  imports: [TypeOrmModule.forFeature([VisitorSession])],
  controllers: [VisitorSessionsController],
  providers: [VisitorSessionsService],
  exports: [VisitorSessionsService],
})
export class VisitorSessionsModule {}
