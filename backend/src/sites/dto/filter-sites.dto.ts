import {
  IsOptional,
  IsString,
  IsEnum,
  IsBooleanString,
  IsIn,
} from 'class-validator';

export class FilterSitesDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsBooleanString()
  prechatEnabled?: string;

  @IsOptional()
  @IsString()
  ownerId?: string;

  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsIn(['createdAt', 'updatedAt', 'name', 'domain', 'id'])
  sortBy?: string;

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC';
}
