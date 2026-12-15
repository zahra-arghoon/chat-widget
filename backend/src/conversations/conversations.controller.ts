import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ConversationsService } from './conversations.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { TransferConversationDto } from './dto/transfer-conversation.dto';
import { CreateVisitorMessageDto } from './dto/create-visitor-message.dto';
import { MessagesService } from './messages.service';
import { UpdateMessageDto } from './dto/update-message.dto';
import { CreateConversationJoinRequestDto } from './dto/create-conversation-join-request.dto';
import { AssignConversationDto } from './dto/assign-conversation.dto';
import { AddConversationParticipantDto } from './dto/add-conversation-participant.dto';
import { BulkAssignConversationsDto } from './dto/bulk-assign-conversations.dto';
import { BulkTransferConversationsDto } from './dto/bulk-transfer-conversations.dto';

@Controller('conversations')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly messagesService: MessagesService,
  ) {}

  @Post('visitor/message')
  visitorMessage(
    @Body() dto: CreateVisitorMessageDto,
    @Headers('x-visitor-session-token') sessionToken: string,
  ) {
    return this.conversationsService.startOrContinueConversation(
      dto,
      sessionToken,
    );
  }

  @Patch('visitor/messages/:id')
  updateVisitorMessage(
    @Param('id') id: string,
    @Body() dto: UpdateMessageDto,
    @Headers('x-visitor-session-token') sessionToken: string,
  ) {
    return this.messagesService.updateForVisitor(id, dto, sessionToken);
  }

  @Delete('visitor/messages/:id')
  removeVisitorMessage(
    @Param('id') id: string,
    @Headers('x-visitor-session-token') sessionToken: string,
  ) {
    return this.messagesService.removeForVisitor(id, sessionToken);
  }

  @Post('visitor/messages/read')
  markVisitorMessagesRead(
    @Body('conversationId') conversationId: string,
    @Headers('x-visitor-session-token') sessionToken: string,
  ) {
    return this.messagesService.markReadByVisitor(conversationId, sessionToken);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  inbox(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.conversationsService.findInbox(siteId, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('attention')
  attention(@Query('siteId') siteId: string, @CurrentUser() user: User) {
    return this.conversationsService.findAttention(siteId, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.conversationsService.findOne(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/history')
  history(@Param('id') id: string, @CurrentUser() user: User) {
    return this.messagesService.findHistory(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/join-requests')
  requestJoin(
    @Param('id') id: string,
    @Body() dto: CreateConversationJoinRequestDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.requestJoin(id, dto.type, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/join-requests/:requestId/approve')
  approveRequest(
    @Param('id') id: string,
    @Param('requestId') requestId: string,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.resolveJoinRequest(
      id,
      requestId,
      true,
      user.id,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/join-requests/:requestId/reject')
  rejectRequest(
    @Param('id') id: string,
    @Param('requestId') requestId: string,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.resolveJoinRequest(
      id,
      requestId,
      false,
      user.id,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('bulk-assign')
  bulkAssign(
    @Body() dto: BulkAssignConversationsDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.bulkAssignDirect(dto, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('bulk-transfer')
  bulkTransfer(
    @Body() dto: BulkTransferConversationsDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.bulkTransfer(dto, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/participants')
  addParticipant(
    @Param('id') id: string,
    @Body() dto: AddConversationParticipantDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.addParticipantDirect(
      id,
      dto.userId,
      user.id,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/participants/:userId')
  removeParticipant(
    @Param('id') id: string,
    @Param('userId') participantUserId: string,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.removeParticipantDirect(
      id,
      participantUserId,
      user.id,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateConversationDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.update(id, dto, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/transfer')
  transfer(
    @Param('id') id: string,
    @Body() dto: TransferConversationDto,
    @CurrentUser() user: User,
  ) {
    return this.conversationsService.transfer(id, dto.newOperatorId, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.conversationsService.removeWithCascade(id, user.id);
  }
  @UseGuards(JwtAuthGuard)
  @Delete('site/:siteId')
  removeAll(@Param('siteId') siteId: string, @CurrentUser() user: User) {
    return this.conversationsService.removeAllForSiteForUser(siteId, user.id);
  }
}
