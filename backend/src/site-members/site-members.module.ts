import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SiteMember } from './entities/site-members.entity';
import { Site } from '../sites/entities/site.entity';
import { SiteMembersService } from './site-members.service';
import { SiteMembersController } from './site-members.controller';
import { User } from '../users/entities/user.entity';
import { Conversation } from '../conversations/entities/conversation.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AuthModule } from '../auth/auth.module';
import { OperatorStatusModule } from '../operator-status/operator-status.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SiteMember, User, Site, Conversation]),
    AuthorizationModule,
    AuthModule,
    OperatorStatusModule,
  ],
  controllers: [SiteMembersController],
  providers: [SiteMembersService],
  exports: [SiteMembersService],
})
export class SiteMembersModule {}
