import { IsInt, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateFileDto {
  @IsUUID()
  siteId: string;

  @IsOptional()
  @IsUUID()
  conversationId?: string;

  @IsString()
  url: string;

  @IsOptional()
  @IsString()
  mimeType?: string;

  @IsOptional()
  @IsInt()
  size?: number;
}
