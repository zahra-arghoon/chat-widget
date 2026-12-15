import { IsEnum, IsOptional } from 'class-validator';
import { Status } from '../enums/operator-status.enum';

export class UpdateOperatorStatusDto {
  @IsOptional()
  @IsEnum(Status)
  status?: Status;
}
