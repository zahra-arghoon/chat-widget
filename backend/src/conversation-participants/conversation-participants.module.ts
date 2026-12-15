import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationParticipant } from './entities/conversation-participants.entity';
import { ConversationParticipantsService } from './conversation-participants.service';

@Module({
  imports: [TypeOrmModule.forFeature([ConversationParticipant])],
  providers: [ConversationParticipantsService],
  exports: [ConversationParticipantsService, TypeOrmModule],
})
export class ConversationParticipantsModule {}
