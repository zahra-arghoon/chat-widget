import { IsEnum, IsOptional, IsString } from 'class-validator';
import { MessageStatus, SenderType } from '../enums/message.enum';

export class UpdateMessageDto {
  @IsOptional()
  @IsString()
  text?: string | null;

}
