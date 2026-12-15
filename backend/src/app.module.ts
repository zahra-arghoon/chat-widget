import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { ConversationsModule } from './conversations/conversations.module';
import { AuthModule } from './auth/auth.module';
import { SitesModule } from './sites/sites.module';
import { VisitorsModule } from './visitors/visitors.module';
import { OperatorStatusModule } from './operator-status/operator-status.module';
import { ConversationParticipantsModule } from './conversation-participants/conversation-participants.module';
import { FilesModule } from './files/files.module';
import { VisitorSessionsModule } from './visitor-sessions/visitor-session.module';
import { SiteMembersModule } from './site-members/site-members.module';
import { AuthorizationModule } from './authorization/authorization.module';
import { SiteConfigModule } from './site-config/site-config.module';
import { TagsModule } from './tags/tags.module';
import { VisitorAuthModule } from './visitor-auth/visitor-auth.module';
import { RealtimeModule } from './realtime/realtime.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST', 'localhost'),
        port: parseInt(config.get('DB_PORT') || '5432', 10),
        username: config.get('DB_USERNAME', 'postgres'),
        password: config.get('DB_PASSWORD'),
        database: config.get('DB_NAME', 'goftinoDb'),
        autoLoadEntities: true,
        synchronize: false,
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
        migrationsRun: false,
      }),
    }),
    AuthorizationModule,
    AuthModule,
    UsersModule,
    SitesModule,
    SiteMembersModule,
    SiteConfigModule,
    VisitorsModule,
    VisitorSessionsModule,
    VisitorAuthModule,
    OperatorStatusModule,
    ConversationsModule,
    ConversationParticipantsModule,
    TagsModule,
    FilesModule,
    RealtimeModule,
  ],
})
export class AppModule {}
