import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationsService } from './conversations.service';
import { ConversationsController } from './conversations.controller';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { ConversationEvent } from './entities/conversation-event.entity';
import { ConversationJoinRequest } from './entities/conversation-join-request.entity';
import { ConversationParticipant } from '../conversation-participants/entities/conversation-participants.entity';
import { Site } from '../sites/entities/site.entity';
import { Visitor } from '../visitors/entities/visitors.entity';
import { Files } from '../files/entities/file.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-session.module';
import { OperatorStatusModule } from '../operator-status/operator-status.module';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { OperatorStatus } from '../operator-status/entities/operator-status.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Conversation,
      Message,
      ConversationEvent,
      ConversationJoinRequest,
      ConversationParticipant,
      Site,
      Visitor,
      Files,
      SiteConfig,
      OperatorStatus,
      SiteMember,
    ]),
    AuthorizationModule,
    RealtimeModule,
    VisitorSessionsModule,
    OperatorStatusModule,
  ],
  controllers: [ConversationsController, MessagesController],
  providers: [ConversationsService, MessagesService],
  exports: [ConversationsService, MessagesService],
})
export class ConversationsModule {}
