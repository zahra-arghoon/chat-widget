import { IsUUID } from 'class-validator';

export class TransferConversationDto {
  @IsUUID()
  newOperatorId: string;
}
