import { IsOptional, IsUUID } from 'class-validator';

export class RemoveMemberDto {
  @IsOptional()
  @IsUUID()
  reassignToUserId?: string;
}
