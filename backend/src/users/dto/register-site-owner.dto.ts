import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterSiteOwnerDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  siteName?: string;

  @IsOptional()
  @IsString()
  domain?: string;

  @IsOptional()
  @IsString()
  color?: string;
}
