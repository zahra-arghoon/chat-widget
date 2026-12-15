import {
  ArrayMinSize,
  Equals,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { SenderType } from '../enums/message.enum';

export class CreateSystemConversationDto {
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('all', { each: true })
  visitorIds: string[];

  @Equals(SenderType.SYSTEM)
  senderType: SenderType;

  @IsString()
  text: string;

  @IsOptional()
  @IsUUID()
  fileId?: string;
}
