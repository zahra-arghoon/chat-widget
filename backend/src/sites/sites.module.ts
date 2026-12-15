import { Module } from '@nestjs/common';
import { SitesController } from './sites.controller';
import { SitesService } from './sites.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Site } from './entities/site.entity';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { ConversationsModule } from '../conversations/conversations.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Site, SiteConfig, SiteMember]),
    AuthorizationModule,
    ConversationsModule,
  ],
  controllers: [SitesController],
  providers: [SitesService],
  exports: [SitesService],
})
export class SitesModule {}
