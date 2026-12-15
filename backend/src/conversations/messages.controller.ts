import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MessagesService } from './messages.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@Controller('conversations/:conversationId/messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Post()
  create(
    @Param('conversationId') conversationId: string,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: User,
  ) {
    return this.messagesService.create(conversationId, dto, user.id);
  }

  @Get()
  findAll(
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: User,
    @Query('includeInternal') includeInternal?: string,
  ) {
    return this.messagesService.findByConversationId(
      conversationId,
      user.id,
      includeInternal !== 'false',
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.messagesService.remove(id, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMessageDto,
    @CurrentUser() user: User,
  ) {
    return this.messagesService.update(id, dto, user.id);
  }

  @Post('read')
  markRead(
    @Param('conversationId') conversationId: string,
    @CurrentUser() user: User,
  ) {
    return this.messagesService.markReadByOperator(conversationId, user.id);
  }
}
