import { IsString, MinLength } from 'class-validator';
import { IsPassword } from '../../common/decorators/is-password.decorator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  currentPassword: string;

  @IsPassword()
  newPassword: string;
}
