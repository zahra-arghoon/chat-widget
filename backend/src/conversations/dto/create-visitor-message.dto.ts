import { IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateVisitorMessageDto {
  @IsUUID()
  siteId: string;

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
  @IsString()
  title?: string;
}
