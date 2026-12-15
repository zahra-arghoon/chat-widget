import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Files } from './entities/file.entity';
import { FilesService } from './files.service';
import { FilesController } from './files.controller';
import { AuthorizationModule } from '../authorization/authorization.module';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-session.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Files]),
    AuthorizationModule,
    VisitorSessionsModule,
  ],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
