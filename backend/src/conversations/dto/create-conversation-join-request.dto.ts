import { IsEnum } from 'class-validator';
import { ConversationJoinRequestType } from '../enums/conversation-join-request.enum';
export class CreateConversationJoinRequestDto {
  @IsEnum(ConversationJoinRequestType) type: ConversationJoinRequestType;
}
