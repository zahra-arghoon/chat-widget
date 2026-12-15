import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from './entities/user.entity';
import { Site } from '../sites/entities/site.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { SitesModule } from '../sites/sites.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Site, SiteMember, SiteConfig]),
    forwardRef(() => SitesModule),
    AuthModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
