import { IsString } from 'class-validator';
import { IsPassword } from '../../common/decorators/is-password.decorator';

export class ResetPasswordDto {
  @IsString()
  token: string;

  @IsPassword()
  newPassword: string;
}
