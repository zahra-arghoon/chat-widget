import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { ConversationParticipantRoles } from '../enums/conversation-participant.enum';

export class CreateConversationParticipantDto {
  @IsUUID()
  conversationId: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsEnum(ConversationParticipantRoles)
  role: ConversationParticipantRoles;
}
