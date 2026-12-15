import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationService } from './authorization.service';
import { Site } from '../sites/entities/site.entity';
import { Conversation } from '../conversations/entities/conversation.entity';
import { ConversationParticipant } from '../conversation-participants/entities/conversation-participants.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Site,
      Conversation,
      ConversationParticipant,
    ]),
  ],
  providers: [AuthorizationService],
  exports: [AuthorizationService],
})
export class AuthorizationModule {}
