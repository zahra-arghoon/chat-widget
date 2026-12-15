import { IsEnum, IsOptional, IsString } from 'class-validator';
import {
  ConversationPriority,
  ConversationStatus,
} from '../enums/conversation.enum';

export class UpdateConversationDto {
  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;

  @IsOptional()
  @IsEnum(ConversationPriority)
  priority?: ConversationPriority;

  @IsOptional()
  @IsString()
  title?: string;
}
