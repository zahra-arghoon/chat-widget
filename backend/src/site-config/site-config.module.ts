import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  IsBoolean,
  IsArray,
  IsIn,
  IsInt,
  Max,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { SiteConfig } from './entities/site-config.entity';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AuthorizationService } from '../authorization/authorization.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { User } from '../users/entities/user.entity';
import { RealtimeGateway, RealtimeModule } from '../realtime/realtime.module';

export class UpdateSiteConfigDto {
  @IsOptional()
  @IsString()
  welcomeMessage?: string;

  @IsOptional()
  @IsBoolean()
  prechatEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsIn(['name', 'email', 'phone'], { each: true })
  requiredVisitorFields?: string[];

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  autoOpenDelay?: number;

  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(604800)
  waitThresholdSeconds?: number;

  @IsOptional()
  @IsObject()
  widgetSettings?: Record<string, unknown>;
}

@Injectable()
export class SiteConfigService {
  constructor(
    @InjectRepository(SiteConfig)
    private readonly configRepository: Repository<SiteConfig>,
    private readonly authorizationService: AuthorizationService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async findBySiteId(siteId: string, userId: string): Promise<SiteConfig> {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    const config = await this.configRepository.findOne({ where: { siteId } });
    if (!config) {
      throw new NotFoundException('Site config not found');
    }
    return config;
  }

  async update(
    siteId: string,
    dto: UpdateSiteConfigDto,
    userId: string,
  ): Promise<SiteConfig> {
    await this.authorizationService.assertCanManageSiteSettings(userId, siteId);
    const config = await this.configRepository.findOne({ where: { siteId } });
    if (!config) {
      throw new NotFoundException('Site config not found');
    }
    Object.assign(config, dto);
    const saved = await this.configRepository.save(config);
    this.realtimeGateway.emitToSite(siteId, 'attention_updated', { siteId });
    return saved;
  }
}

@Controller('sites/:siteId/config')
@UseGuards(JwtAuthGuard)
export class SiteConfigController {
  constructor(private readonly siteConfigService: SiteConfigService) {}

  @Get()
  find(@Param('siteId') siteId: string, @CurrentUser() user: User) {
    return this.siteConfigService.findBySiteId(siteId, user.id);
  }

  @Patch()
  update(
    @Param('siteId') siteId: string,
    @Body() dto: UpdateSiteConfigDto,
    @CurrentUser() user: User,
  ) {
    return this.siteConfigService.update(siteId, dto, user.id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SiteConfig]), AuthorizationModule, RealtimeModule],
  controllers: [SiteConfigController],
  providers: [SiteConfigService],
  exports: [SiteConfigService],
})
export class SiteConfigModule {}
