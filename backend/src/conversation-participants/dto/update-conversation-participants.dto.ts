import { IsEnum, IsOptional } from 'class-validator';
import { ConversationParticipantRoles } from '../enums/conversation-participant.enum';
export class UpdateConversationParticipantDto {
  @IsOptional()
  @IsEnum(ConversationParticipantRoles)
  role?: ConversationParticipantRoles;
}
