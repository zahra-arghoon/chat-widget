import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Injectable,
  Module,
  NotFoundException,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { Site } from '../sites/entities/site.entity';
import { VisitorsService } from '../visitors/visitors.service';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';
import { VisitorsModule } from '../visitors/visitors.module';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-session.module';
import { Visitor } from '../visitors/entities/visitors.entity';
import { SiteConfig } from '../site-config/entities/site-config.entity';
import { Conversation } from '../conversations/entities/conversation.entity';
import { Message } from '../conversations/entities/message.entity';
import { ConversationStatus } from '../conversations/enums/conversation.enum';
import { SenderType } from '../conversations/enums/message.enum';

type VisitorField = 'name' | 'email' | 'phone';

type IdentifyResponse = {
  visitor: Pick<Visitor, 'publicId' | 'name' | 'email' | 'phone' | 'siteId'>;
  sessionToken: string;
  siteId: string;
  conversation: {
    id: string;
    status: ConversationStatus;
    title: string | null;
    updatedAt: Date;
  } | null;
  messages: Array<{
    id: string;
    text: string | null;
    senderType: SenderType;
    fileId: string | null;
    editedAt: Date | null;
    readAt: Date | null;
    deletedAt: Date | null;
    createdAt: Date;
  }>;
};

export class IdentifyVisitorDto {
  @IsString()
  siteKey: string;

  @IsOptional()
  @IsString()
  visitorPublicId?: string;

  @IsOptional()
  @IsBoolean()
  resumeSession?: boolean;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  userAgent?: string;

  @IsOptional()
  @IsString()
  ip?: string;
}

@Injectable()
export class VisitorAuthService {
  constructor(
    @InjectRepository(Site)
    private readonly siteRepository: Repository<Site>,
    @InjectRepository(SiteConfig)
    private readonly siteConfigRepository: Repository<SiteConfig>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    private readonly visitorsService: VisitorsService,
    private readonly visitorSessionsService: VisitorSessionsService,
  ) {}

  async identify(
    dto: IdentifyVisitorDto,
    sessionToken?: string,
  ): Promise<IdentifyResponse> {
    const site = await this.siteRepository.findOne({
      where: {
        siteKey: dto.siteKey,
        deletedAt: IsNull(),
      },
      select: { id: true },
    });

    if (!site) {
      throw new BadRequestException('Invalid site key');
    }

    if (dto.resumeSession) {
      return this.resumeSession(site.id, dto.visitorPublicId, sessionToken);
    }

    if (sessionToken) {
      throw new BadRequestException(
        'Session token can only be used when resuming a session',
      );
    }

    if (dto.visitorPublicId) {
      const visitor = await this.visitorsService.findByPublicId(
        site.id,
        dto.visitorPublicId,
      );
      return this.createSessionForVisitor(visitor, dto);
    }

    await this.assertRequiredFields(site.id, dto);

    return this.siteRepository.manager.transaction(async (manager) => {
      const visitor = await this.visitorsService.create(
        {
          siteId: site.id,
          name: dto.name,
          email: dto.email,
          phone: dto.phone,
        },
        manager,
      );
      return this.createSessionForVisitor(visitor, dto, manager);
    });
  }

  private async resumeSession(
    siteId: string,
    visitorPublicId: string | undefined,
    sessionToken: string | undefined,
  ): Promise<IdentifyResponse> {
    if (!sessionToken?.trim()) {
      throw new BadRequestException(
        'Session token is required when resuming a session',
      );
    }

    const normalizedToken = sessionToken.trim();
    const session =
      await this.visitorSessionsService.findActiveByToken(normalizedToken);
    if (session.visitor.siteId !== siteId) {
      throw new UnauthorizedException('Session does not belong to this site');
    }
    if (visitorPublicId && visitorPublicId !== session.visitor.publicId) {
      throw new UnauthorizedException(
        'Session does not belong to this visitor',
      );
    }

    return this.toResponse(session.visitor, normalizedToken);
  }

  private async assertRequiredFields(
    siteId: string,
    dto: IdentifyVisitorDto,
  ): Promise<void> {
    const config = await this.siteConfigRepository.findOne({
      where: { siteId },
      select: { requiredVisitorFields: true },
    });
    const missingFields = (config?.requiredVisitorFields || []).filter(
      (field) => !dto[field as VisitorField]?.trim(),
    );
    if (missingFields.length) {
      throw new BadRequestException(
        `Missing required visitor fields: ${missingFields.join(', ')}`,
      );
    }
  }

  private async createSessionForVisitor(
    visitor: Visitor,
    dto: IdentifyVisitorDto,
    manager?: EntityManager,
  ): Promise<IdentifyResponse> {
    const { sessionToken } = await this.visitorSessionsService.create(
      {
        visitorId: visitor.id,
        userAgent: dto.userAgent,
        ip: dto.ip,
      },
      manager,
    );
    return this.toResponse(visitor, sessionToken);
  }

  private async toResponse(
    visitor: Visitor,
    sessionToken: string,
  ): Promise<IdentifyResponse> {
    const conversation = await this.conversationRepository.findOne({
      where: {
        visitorId: visitor.id,
        status: ConversationStatus.OPEN,
        deletedAt: IsNull(),
      },
      order: { updatedAt: 'DESC' },
    });
    const messages = conversation
      ? await this.messageRepository.find({
          where: {
            conversationId: conversation.id,
            senderType: In([
              SenderType.VISITOR,
              SenderType.OPERATOR,
              SenderType.SYSTEM,
            ]),
          },
          order: { createdAt: 'ASC' },
          withDeleted: true,
        })
      : [];

    return {
      visitor: {
        publicId: visitor.publicId,
        name: visitor.name,
        email: visitor.email,
        phone: visitor.phone,
        siteId: visitor.siteId,
      },
      sessionToken,
      siteId: visitor.siteId,
      conversation: conversation
        ? {
            id: conversation.id,
            status: conversation.status,
            title: conversation.title,
            updatedAt: conversation.updatedAt,
          }
        : null,
      messages: messages.map((message) => ({
        id: message.id,
        text: message.text,
        senderType: message.senderType,
        fileId: message.fileId,
        editedAt: message.editedAt,
        readAt: message.readAt,
        deletedAt: message.deletedAt,
        createdAt: message.createdAt,
      })),
    };
  }

  async resolveByPublicId(siteKey: string, publicId: string) {
    const site = await this.siteRepository.findOne({ where: { siteKey } });
    if (!site) {
      throw new NotFoundException('Site not found');
    }
    const visitor = await this.visitorsService.findByPublicId(
      site.id,
      publicId,
    );
    return {
      publicId: visitor.publicId,
      name: visitor.name,
      email: visitor.email,
      phone: visitor.phone,
      siteId: site.id,
    };
  }
}

@Controller('visitor-auth')
export class VisitorAuthController {
  constructor(private readonly visitorAuthService: VisitorAuthService) {}

  @Post('identify')
  identify(
    @Body() dto: IdentifyVisitorDto,
    @Headers('x-visitor-session-token') existingSessionToken?: string,
  ) {
    return this.visitorAuthService.identify(dto, existingSessionToken);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Site, SiteConfig, Conversation, Message]),
    VisitorsModule,
    VisitorSessionsModule,
  ],
  controllers: [VisitorAuthController],
  providers: [VisitorAuthService],
  exports: [VisitorAuthService],
})
export class VisitorAuthModule {}
