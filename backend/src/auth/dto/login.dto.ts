import { IsEmail, IsString, MinLength } from 'class-validator';
// import { IsLoginPassword } from '../../common/decorators/is-password.decorator';

export class LoginDto {
  @IsEmail()
  email: string;

  // @IsLoginPassword()
  @IsString()
  @MinLength(1)
  password: string;
}
