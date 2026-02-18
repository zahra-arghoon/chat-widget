import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from './entities/message.entity';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { ConversationsService } from './conversations.service';

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    private readonly conversationsService: ConversationsService,
  ) {}

  async create(conversationId: string, createMessageDto: CreateMessageDto): Promise<Message> {
    const hasText = 'text' in createMessageDto;
    const hasFile = 'file' in createMessageDto;
    if (!hasText && !hasFile) {
      throw new BadRequestException('At least one of text or file must be sent');
    }
    await this.conversationsService.findOne(conversationId);
    const message = this.messageRepository.create({
      ...createMessageDto,
      conversationId,
    });
    return this.messageRepository.save(message);
  }

  async findByConversationId(conversationId: string): Promise<Message[]> {
    await this.conversationsService.findOne(conversationId);
    return this.messageRepository.find({
      where: { conversationId },
      order: { createdAt: 'ASC' },
    });
  }

  async findOne(id: string): Promise<Message> {
    const message = await this.messageRepository.findOne({
      where: { id },
      relations: ['conversation'],
    });
    if (!message) {
      throw new NotFoundException(`Message with id ${id} not found`);
    }
    return message;
  }

  async update(id: string, updateMessageDto: UpdateMessageDto): Promise<Message> {
    const message = await this.findOne(id);
    Object.assign(message, updateMessageDto);
    return this.messageRepository.save(message);
  }

  async remove(id: string): Promise<void> {
    const message = await this.findOne(id);
    await this.messageRepository.remove(message);
  }
}
