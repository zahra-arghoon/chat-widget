import { IsEmail, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateVisitorDto {
  @IsUUID()
  siteId: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
