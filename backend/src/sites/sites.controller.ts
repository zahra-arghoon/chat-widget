import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SitesService } from './sites.service';
import { CreateSiteDto } from './dto/create-site.dto';
import { UpdateSiteDto } from './dto/update-site.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { TransferOwnershipDto } from './dto/transfer-ownership.dto';

@Controller('sites')
export class SitesController {
  constructor(private readonly sitesService: SitesService) {}

  @Get('public/:siteKey')
  findBySiteKey(@Param('siteKey') siteKey: string) {
    return this.sitesService.findBySiteKey(siteKey);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() dto: CreateSiteDto, @CurrentUser() user: User) {
    return this.sitesService.create(dto, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  findAll(@CurrentUser() user: User) {
    return this.sitesService.findAllForUser(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('names')
  siteNames(@CurrentUser() user: User) {
    return this.sitesService.siteNamesForUser(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sitesService.findOne(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/regenerate-api-key')
  regenerateApiKey(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sitesService.regenerateApiKey(id, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/transfer-ownership')
  transferOwnership(
    @Param('id') id: string,
    @Body() dto: TransferOwnershipDto,
    @CurrentUser() user: User,
  ) {
    return this.sitesService.transferOwnership(id, dto.newOwnerId, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateSiteDto,
    @CurrentUser() user: User,
  ) {
    return this.sitesService.update(id, dto, user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: User) {
    return this.sitesService.removeWithCascade(id, user.id);
  }
}
