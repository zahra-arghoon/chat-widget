import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { ConversationParticipant } from './entities/conversation-participants.entity';
import { ConversationParticipantRoles } from './enums/conversation-participant.enum';

@Injectable()
export class ConversationParticipantsService {
  constructor(
    @InjectRepository(ConversationParticipant)
    private readonly participantRepository: Repository<ConversationParticipant>,
  ) {}

  async listHistory(
    conversationId: string,
  ): Promise<ConversationParticipant[]> {
    return this.participantRepository.find({
      where: { conversationId },
      order: { startedAt: 'ASC' },
    });
  }

  async listActive(conversationId: string): Promise<ConversationParticipant[]> {
    return this.participantRepository.find({
      where: { conversationId, endedAt: IsNull() },
      order: { startedAt: 'ASC' },
    });
  }

  async addParticipant(
    conversationId: string,
    userId: string,
    role: ConversationParticipantRoles = ConversationParticipantRoles.PARTICIPANT,
  ): Promise<ConversationParticipant> {
    const participant = this.participantRepository.create({
      conversationId,
      userId,
      role,
      startedAt: new Date(),
      endedAt: null,
    });
    return this.participantRepository.save(participant);
  }
}
