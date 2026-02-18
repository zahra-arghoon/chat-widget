import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { MessageStatus, SenderType } from '../enums/message.enum';

export class CreateMessageDto {
  @IsOptional()
  @IsString()
  text?: string | null;

  @IsOptional()
  @IsString()
  file?: string | null;

  @IsEnum(SenderType)
  senderType: SenderType;

}
