import { IsEnum, IsUUID } from 'class-validator';
import { Status } from '../enums/operator-status.enum';

export class CreateOperatorStatusDto {
  @IsUUID()
  siteMemberId: string;

  @IsEnum(Status)
  status: Status;
}
