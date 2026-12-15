import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { Tag } from './entities/tag.entity';
import { ConversationTag } from './entities/conversation-tag.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AuthorizationService } from '../authorization/authorization.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { ConversationEvent } from '../conversations/entities/conversation-event.entity';
import { ConversationEventType } from '../conversations/enums/conversation-event.enum';

export class CreateTagDto {
  @IsUUID()
  siteId: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  color?: string;
}

@Injectable()
export class TagsService {
  constructor(
    @InjectRepository(Tag)
    private readonly tagRepository: Repository<Tag>,
    @InjectRepository(ConversationTag)
    private readonly conversationTagRepository: Repository<ConversationTag>,
    @InjectRepository(ConversationEvent)
    private readonly eventRepository: Repository<ConversationEvent>,
    private readonly authorizationService: AuthorizationService,
  ) {}

  async create(dto: CreateTagDto, userId: string): Promise<Tag> {
    await this.authorizationService.assertCanManageMembers(userId, dto.siteId);
    const tag = this.tagRepository.create(dto);
    return this.tagRepository.save(tag);
  }

  async list(siteId: string, userId: string): Promise<Tag[]> {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    return this.tagRepository.find({
      where: { siteId },
      order: { name: 'ASC' },
    });
  }

  async addToConversation(
    conversationId: string,
    tagId: string,
    userId: string,
  ): Promise<ConversationTag> {
    const { conversation } =
      await this.authorizationService.assertCanViewConversation(
        userId,
        conversationId,
      );
    const tag = await this.tagRepository.findOne({ where: { id: tagId } });
    if (!tag || tag.siteId !== conversation.siteId) {
      throw new NotFoundException('Tag not found for this site');
    }

    const existing = await this.conversationTagRepository.findOne({
      where: { conversationId, tagId },
    });
    if (existing) {
      return existing;
    }

    const link = await this.conversationTagRepository.save(
      this.conversationTagRepository.create({ conversationId, tagId }),
    );

    await this.eventRepository.save(
      this.eventRepository.create({
        conversationId,
        actorUserId: userId,
        type: ConversationEventType.TAG_ADDED,
        metadata: { tagId, tagName: tag.name },
      }),
    );

    return link;
  }

  async removeFromConversation(
    conversationId: string,
    tagId: string,
    userId: string,
  ): Promise<void> {
    await this.authorizationService.assertCanViewConversation(
      userId,
      conversationId,
    );
    const link = await this.conversationTagRepository.findOne({
      where: { conversationId, tagId },
    });
    if (!link) {
      throw new NotFoundException('Conversation tag not found');
    }
    await this.conversationTagRepository.remove(link);
    await this.eventRepository.save(
      this.eventRepository.create({
        conversationId,
        actorUserId: userId,
        type: ConversationEventType.TAG_REMOVED,
        metadata: { tagId },
      }),
    );
  }

  async softDeleteTag(tagId: string, userId: string): Promise<void> {
    const tag = await this.tagRepository.findOne({ where: { id: tagId } });
    if (!tag) {
      throw new NotFoundException('Tag not found');
    }
    await this.authorizationService.assertCanManageMembers(userId, tag.siteId);
    await this.tagRepository.softRemove(tag);
  }
}

@Controller('tags')
@UseGuards(JwtAuthGuard)
export class TagsController {
  constructor(private readonly tagsService: TagsService) {}

  @Post()
  create(@Body() dto: CreateTagDto, @CurrentUser() user: User) {
    return this.tagsService.create(dto, user.id);
  }

  @Get()
  list(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.tagsService.list(siteId, user.id);
  }

  @Post('conversations/:conversationId/:tagId')
  addToConversation(
    @Param('conversationId') conversationId: string,
    @Param('tagId') tagId: string,
    @CurrentUser() user: User,
  ) {
    return this.tagsService.addToConversation(conversationId, tagId, user.id);
  }

  @Delete('conversations/:conversationId/:tagId')
  removeFromConversation(
    @Param('conversationId') conversationId: string,
    @Param('tagId') tagId: string,
    @CurrentUser() user: User,
  ) {
    return this.tagsService.removeFromConversation(
      conversationId,
      tagId,
      user.id,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.tagsService.softDeleteTag(id, user.id);
  }
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Tag, ConversationTag, ConversationEvent]),
    AuthorizationModule,
  ],
  controllers: [TagsController],
  providers: [TagsService],
  exports: [TagsService],
})
export class TagsModule {}
