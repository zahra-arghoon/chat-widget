import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Visitor } from './entities/visitors.entity';
import { UpdateVisitorDto } from './dto/update-visitors.dto';
import { AuthorizationService } from '../authorization/authorization.service';
import * as crypto from 'crypto';

@Injectable()
export class VisitorsService {
  constructor(
    @InjectRepository(Visitor)
    private readonly visitorsRepository: Repository<Visitor>,
    private readonly authorizationService: AuthorizationService,
  ) {}

  generatePublicId(): string {
    return crypto.randomBytes(24).toString('hex');
  }

  async create(
    input: {
      siteId: string;
      name?: string;
      email?: string;
      phone?: string;
    },
    manager?: EntityManager,
  ): Promise<Visitor> {
    const repo = manager
      ? manager.getRepository(Visitor)
      : this.visitorsRepository;

    const visitor = repo.create({
      siteId: input.siteId,
      publicId: this.generatePublicId(),
      name: input.name || null,
      email: input.email || null,
      phone: input.phone || null,
      firstSeenAt: new Date(),
      lastSeenAt: new Date(),
    });
    return repo.save(visitor);
  }

  async findByPublicId(siteId: string, publicId: string): Promise<Visitor> {
    const visitor = await this.visitorsRepository.findOne({
      where: { siteId, publicId },
    });
    if (!visitor) {
      throw new NotFoundException('Visitor not found');
    }
    return visitor;
  }

  async findAllForSite(siteId: string, userId: string): Promise<Visitor[]> {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    return this.visitorsRepository.find({
      where: { siteId },
      order: { lastSeenAt: 'DESC' },
    });
  }

  async findOne(id: string, userId: string): Promise<Visitor> {
    const visitor = await this.visitorsRepository.findOne({ where: { id } });
    if (!visitor) {
      throw new NotFoundException(`Visitor with id ${id} not found`);
    }
    await this.authorizationService.assertCanAccessSite(userId, visitor.siteId);
    return visitor;
  }

  async update(
    id: string,
    dto: UpdateVisitorDto,
    userId: string,
  ): Promise<Visitor> {
    const visitor = await this.findOne(id, userId);
    Object.assign(visitor, dto);
    return this.visitorsRepository.save(visitor);
  }
}
