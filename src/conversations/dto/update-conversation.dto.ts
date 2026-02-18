import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { ConversationStatus } from '../enums/conversation.enum';

export class UpdateConversationDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;
}
