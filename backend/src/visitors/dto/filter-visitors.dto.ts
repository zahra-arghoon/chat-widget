import { IsOptional, IsBoolean, IsString, IsEnum, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';

export class FilterVisitorsDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  search?: string; // Search across multiple fields

  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  includeDeleted?: boolean;

  @IsOptional()
  @IsString()
  siteId?: string;

  @IsOptional()
  @IsIn(['createdAt', 'updatedAt', 'name', 'email', 'id'])
  sortBy?: string;

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}
