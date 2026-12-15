import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { SenderType } from '../enums/message.enum';

export class CreateMessageDto {
  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsUUID()
  fileId?: string;

  @IsOptional()
  @IsUUID()
  replyToId?: string;

  @IsOptional()
  @IsEnum(SenderType)
  senderType?: SenderType;
}
