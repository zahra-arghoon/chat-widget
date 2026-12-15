import { IsOptional, IsString } from 'class-validator';

export class CreateSiteDto {
  @IsString()
  name: string;

  @IsString()
  domain: string;

  @IsOptional()
  @IsString()
  color?: string;
}
