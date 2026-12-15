import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { FilesService } from './files.service';
import { CreateFileDto } from './dto/create-file.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';

@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateFileDto, @CurrentUser() user: User) {
    return this.filesService.create(dto, user.id);
  }

  @Post('visitor')
  createForVisitor(
    @Body() dto: CreateFileDto,
    @Headers('x-visitor-session-token') sessionToken: string,
  ) {
    return this.filesService.createForVisitor(dto, sessionToken);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.filesService.findOne(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.filesService.remove(id, user.id);
  }
}
