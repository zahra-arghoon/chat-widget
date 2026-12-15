import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Files } from './entities/file.entity';
import { CreateFileDto } from './dto/create-file.dto';
import { AuthorizationService } from '../authorization/authorization.service';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';

@Injectable()
export class FilesService {
  constructor(
    @InjectRepository(Files)
    private readonly filesRepository: Repository<Files>,
    private readonly authorizationService: AuthorizationService,
    private readonly visitorSessionsService: VisitorSessionsService,
  ) {}

  async create(dto: CreateFileDto, userId: string): Promise<Files> {
    await this.authorizationService.assertCanAccessSite(userId, dto.siteId);
    if (dto.conversationId) {
      await this.authorizationService.assertCanViewConversation(
        userId,
        dto.conversationId,
      );
    }
    const file = this.filesRepository.create(dto);
    return this.filesRepository.save(file);
  }

  async createForVisitor(
    dto: CreateFileDto,
    sessionToken: string,
  ): Promise<Files> {
    const session =
      await this.visitorSessionsService.findActiveByToken(sessionToken);
    if (session.visitor.siteId !== dto.siteId) {
      throw new ForbiddenException('Visitor session does not belong to this site');
    }
    const file = this.filesRepository.create(dto);
    return this.filesRepository.save(file);
  }

  async findOne(id: string, userId: string): Promise<Files> {
    const file = await this.filesRepository.findOne({ where: { id } });
    if (!file) {
      throw new NotFoundException(`File with id ${id} not found`);
    }
    await this.authorizationService.assertCanAccessSite(userId, file.siteId);
    return file;
  }

  async remove(id: string, userId: string): Promise<void> {
    const file = await this.findOne(id, userId);
    await this.filesRepository.softRemove(file);
  }
}
