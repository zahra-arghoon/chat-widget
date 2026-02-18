import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { ConversationStatus } from '../enums/conversation.enum';

export class CreateConversationDto {
  @IsUUID()
  userId: string;

  @IsString()
  title: string;

}
