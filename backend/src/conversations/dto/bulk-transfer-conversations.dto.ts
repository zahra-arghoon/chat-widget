import { IsUUID } from 'class-validator';

export class BulkTransferConversationsDto {
  @IsUUID()
  siteId: string;

  @IsUUID()
  newOperatorId: string;

  @IsUUID()
  fromOperatorId: string;
}
