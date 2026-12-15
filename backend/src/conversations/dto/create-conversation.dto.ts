import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { SenderType } from '../enums/message.enum';

export class CreateConversationDto {
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsUUID()
  visitorId?: string;

  @IsOptional()
  @IsUUID()
  senderId?: string;

  @IsEnum(SenderType)
  senderType: SenderType;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsString()
  conversationTitle?: string;

  @IsOptional()
  @IsUUID()
  fileId?: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;

  @IsOptional()
  @IsUUID()
  assignedOperatorId?: string;

  @IsOptional()
  @IsBoolean()
  adminAnswered?: boolean;
}
