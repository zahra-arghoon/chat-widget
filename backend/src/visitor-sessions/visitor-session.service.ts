import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import { VisitorSession } from './entities/visitor-session.entity';
import { CreateVisitorSessionDto } from './dto/create-visitor-session.dto';
import * as crypto from 'crypto';

@Injectable()
export class VisitorSessionsService {
  constructor(
    @InjectRepository(VisitorSession)
    private readonly sessionsRepository: Repository<VisitorSession>,
  ) {}

  private generateSessionToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  private hashSessionToken(sessionToken: string): string {
    return crypto.createHash('sha256').update(sessionToken).digest('hex');
  }

  async create(
    dto: CreateVisitorSessionDto,
    manager?: EntityManager,
  ): Promise<{ session: VisitorSession; sessionToken: string }> {
    const repo = manager
      ? manager.getRepository(VisitorSession)
      : this.sessionsRepository;

    const sessionToken = this.generateSessionToken();
    const session = repo.create({
      ...dto,
      sessionTokenHash: this.hashSessionToken(sessionToken),
    });
    return { session: await repo.save(session), sessionToken };
  }

  async findByToken(sessionToken: string): Promise<VisitorSession> {
    if (typeof sessionToken !== 'string' || !sessionToken.trim()) {
      throw new UnauthorizedException('Visitor session token is required');
    }
    const normalizedToken = sessionToken.trim();

    const session = await this.sessionsRepository.findOne({
      where: { sessionTokenHash: this.hashSessionToken(normalizedToken) },
      relations: ['visitor'],
      select: {
        id: true,
        visitorId: true,
        userAgent: true,
        ip: true,
        country: true,
        device: true,
        browser: true,
        os: true,
        socketConnectionId: true,
        endedAt: true,
        createdAt: true,
        updatedAt: true,
        visitor: {
          id: true,
          siteId: true,
          publicId: true,
          name: true,
          email: true,
          phone: true,
        },
      },
    });
    if (!session) {
      throw new UnauthorizedException('Invalid visitor session token');
    }
    return session;
  }

  async findActiveByToken(sessionToken: string): Promise<VisitorSession> {
    const session = await this.findByToken(sessionToken);
    if (session.endedAt) {
      throw new UnauthorizedException('Visitor session has ended');
    }
    return session;
  }

  async findActiveSessions(visitorId: string): Promise<VisitorSession[]> {
    return this.sessionsRepository.find({
      where: { visitorId, endedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });
  }

  async findForVisitor(visitorId: string): Promise<VisitorSession[]> {
    return this.sessionsRepository.find({
      where: { visitorId },
      order: { createdAt: 'DESC' },
    });
  }

  async endSession(sessionToken: string): Promise<void> {
    const session = await this.findActiveByToken(sessionToken);
    session.endedAt = new Date();
    await this.sessionsRepository.save(session);
  }

  async updateSocketConnection(
    sessionToken: string,
    socketConnectionId: string | null,
  ): Promise<VisitorSession> {
    const session = await this.findActiveByToken(sessionToken);
    session.socketConnectionId = socketConnectionId;
    return this.sessionsRepository.save(session);
  }
}
