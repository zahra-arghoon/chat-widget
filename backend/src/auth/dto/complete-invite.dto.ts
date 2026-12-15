import { IsString } from 'class-validator';
import { IsPassword } from '../../common/decorators/is-password.decorator';

export class CompleteInviteDto {
  @IsString()
  token: string;

  @IsPassword()
  password: string;

  @IsString()
  name: string;
}
