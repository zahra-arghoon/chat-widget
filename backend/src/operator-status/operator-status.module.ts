import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OperatorStatus } from './entities/operator-status.entity';
import { OperatorStatusService } from './operator-status.service';
import { OperatorStatusController } from './operator-status.controller';
import { AuthorizationModule } from '../authorization/authorization.module';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [TypeOrmModule.forFeature([OperatorStatus, SiteMember]), AuthorizationModule, RealtimeModule],
  controllers: [OperatorStatusController],
  providers: [OperatorStatusService],
  exports: [OperatorStatusService],
})
export class OperatorStatusModule {}
