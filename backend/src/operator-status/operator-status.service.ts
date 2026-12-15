import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { OperatorStatus } from './entities/operator-status.entity';
import { Status } from './enums/operator-status.enum';
import { AuthorizationService } from '../authorization/authorization.service';
import { SiteMember } from '../site-members/entities/site-members.entity';
import { RealtimeGateway } from '../realtime/realtime.module';

@Injectable()
export class OperatorStatusService {
  constructor(
    @InjectRepository(OperatorStatus)
    private readonly statusRepository: Repository<OperatorStatus>,
    @InjectRepository(SiteMember)
    private readonly siteMemberRepository: Repository<SiteMember>,
    private readonly authorizationService: AuthorizationService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async upsert(
    userId: string,
    siteId: string,
    status: Status,
  ): Promise<OperatorStatus> {
    const member = await this.findActiveMember(userId, siteId);
    let record = await this.statusRepository.findOne({
      where: { siteMemberId: member.id },
    });
    if (!record) {
      record = this.statusRepository.create({
        siteMemberId: member.id,
        status,
      });
    } else {
      record.status = status;
    }
    const saved = await this.statusRepository.save(record);
    this.realtimeGateway.emitToSite(siteId, 'operator_status_updated', {
      userId,
      status: saved.status,
    });
    return saved;
  }

  async findForUserAtSite(
    userId: string,
    siteId: string,
  ): Promise<OperatorStatus> {
    const member = await this.findActiveMember(userId, siteId);
    return this.findByMember(member.id);
  }

  async findByMember(siteMemberId: string): Promise<OperatorStatus> {
    const record = await this.statusRepository.findOne({
      where: { siteMemberId },
    });
    if (!record) {
      throw new NotFoundException('Operator status not found');
    }
    return record;
  }

  async listForSite(siteId: string, userId: string): Promise<OperatorStatus[]> {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    return this.statusRepository
      .createQueryBuilder('status')
      .innerJoin('site_members', 'member', 'member.id = status.site_member_id')
      .where('member.site_id = :siteId', { siteId })
      .andWhere('member.deleted_at IS NULL')
      .getMany();
  }

  async findByMemberForUser(
    siteMemberId: string,
    userId: string,
  ): Promise<OperatorStatus> {
    const member = await this.siteMemberRepository.findOne({
      where: { id: siteMemberId, deletedAt: IsNull() },
    });
    if (!member) throw new NotFoundException('Site member not found');
    await this.authorizationService.assertCanAccessSite(userId, member.siteId);
    return this.findByMember(siteMemberId);
  }

  //TO CHECK: the membr is already checked and placed in this table
  // lets see what could have happened after that you are checking here again?
  // the person who wants to resolve and the person who has a request must both be members of the site
  // the person who is assignee has their proof in conversation table because if they were not a member the conversation
  // main assignee couldnt belong to them we have mechnisms that make sure of these. for requester
  // their proof to be member is checked when they make a request if they were deleted or removed before
  // approve or reject either that reauest must be deleted(plenty of new things has been added to our cascade deleting
  //  that has to be disscussed) so with no request on table this feature will return error . if the request is there but their operator
  // has been removed so yes this is the only place that their membersship needs to be doublechecked.
  // if the only place that this method is used is approve or rejecting a request you need to comeback here.
  // the new places that needs to be checked after a member removal is join-requests and operator-status.
  async assertCanReceiveNewAssignment(
    userId: string,
    siteId: string,
  ): Promise<void> {
    const member = await this.findActiveMember(userId, siteId);
    await this.assertMemberCanReceiveNewAssignment(member);
  }

  async assertMemberCanReceiveNewAssignment(
    member: Pick<SiteMember, 'id'>,
  ): Promise<void> {
    const status = await this.statusRepository.findOne({
      where: { siteMemberId: member.id },
    });
    if (status?.status === Status.AWAY) {
      throw new ConflictException(
        'This operator is away and cannot receive a new conversation assignment',
      );
    }
  }

  private async findActiveMember(
    userId: string,
    siteId: string,
  ): Promise<SiteMember> {
    await this.authorizationService.assertCanAccessSite(userId, siteId);
    const member = await this.siteMemberRepository.findOne({
      where: { userId, siteId, deletedAt: IsNull() },
    });
    if (!member)
      throw new NotFoundException('Active site membership not found');
    return member;
  }
}
