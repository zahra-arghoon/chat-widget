import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { SignOptions } from 'jsonwebtoken';
import { User } from '../users/entities/user.entity';
import { UserInvite } from './entities/user-invite.entity';
import { AuthService } from './user-auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { InvitesService } from './invites.service';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { EmailService } from './email.service';
import { PasswordResetToken } from './entities/password-reset-token.entity';
import { RefreshSession } from './entities/refresh-session.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      SiteMember,
      UserInvite,
      PasswordResetToken,
      RefreshSession,
    ]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error('JWT_SECRET environment variable is required');
        }
        return {
          secret,
          signOptions: {
            expiresIn: config.get(
              'ACCESS_TOKEN_EXPIRES_IN',
              '15m',
            ) as SignOptions['expiresIn'],
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, InvitesService, EmailService],
  exports: [AuthService, JwtModule, InvitesService, EmailService],
})
export class AuthModule {}
