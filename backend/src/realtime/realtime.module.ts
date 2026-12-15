import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Injectable, Logger, Module } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthorizationModule } from '../authorization/authorization.module';
import { AuthorizationService } from '../authorization/authorization.service';
import { AuthModule } from '../auth/auth.module';
import { VisitorSessionsModule } from '../visitor-sessions/visitor-session.module';
import { VisitorSessionsService } from '../visitor-sessions/visitor-session.service';
import { Conversation } from '../conversations/entities/conversation.entity';

type SocketAuth =
  | { type: 'operator'; userId: string }
  | {
      type: 'visitor';
      publicId: string;
      siteId: string;
      sessionToken: string;
    };

@Injectable()
@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/realtime',
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly authorizationService: AuthorizationService,
    private readonly visitorSessionsService: VisitorSessionsService,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const authPromise = this.resolveAuth(client);
      client.data.authPromise = authPromise;
      const auth = await authPromise;
      client.data.auth = auth;
      delete client.data.authPromise;

      if (auth.type === 'operator') {
        client.join(`user:${auth.userId}`);
      } else {
        await this.visitorSessionsService.updateSocketConnection(
          auth.sessionToken,
          client.id,
        );
        client.join(`visitor:${auth.publicId}`);
        client.join(`site:${auth.siteId}:visitors`);
      }

      client.emit('connected', { ok: true, type: auth.type });
    } catch (error) {
      this.logger.warn(`Socket connection rejected: ${error}`);
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket) {
    this.logger.debug(`Client disconnected ${client.id}`);
    const auth = client.data.auth as SocketAuth | undefined;
    if (auth?.type === 'visitor') {
      try {
        await this.visitorSessionsService.updateSocketConnection(
          auth.sessionToken,
          null,
        );
      } catch {
        // The session may have been ended while the socket was connected.
      }
    }
  }

  private async resolveAuth(client: Socket): Promise<SocketAuth> {
    const token =
      (client.handshake.auth?.token as string) ||
      (client.handshake.headers?.authorization as string)?.replace(
        /^Bearer\s+/i,
        '',
      );

    const visitorSessionToken = client.handshake.auth?.visitorSessionToken as
      | string
      | undefined;

    if (token) {
      const secret = this.configService.get<string>('JWT_SECRET');
      const payload = this.jwtService.verify<{ sub: string }>(token, {
        secret,
      });
      return { type: 'operator', userId: payload.sub };
    }

    if (visitorSessionToken) {
      const session =
        await this.visitorSessionsService.findActiveByToken(
          visitorSessionToken,
        );
      return {
        type: 'visitor',
        publicId: session.visitor.publicId,
        siteId: session.visitor.siteId,
        sessionToken: visitorSessionToken,
      };
    }

    throw new Error('Unauthorized socket connection');
  }

  @SubscribeMessage('join_site')
  async joinSite(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { siteId: string },
  ) {
    const auth = client.data.auth as SocketAuth;
    if (auth.type !== 'operator') {
      return { ok: false, error: 'Operators only' };
    }
    await this.authorizationService.assertCanAccessSite(
      auth.userId,
      body.siteId,
    );
    client.join(`site:${body.siteId}`);
    return { ok: true };
  }

  @SubscribeMessage('join_conversation')
  async joinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId: string },
  ) {
    let auth = client.data.auth as SocketAuth | undefined;
    if (!auth && client.data.authPromise) {
      try {
        auth = await (client.data.authPromise as Promise<SocketAuth>);
      } catch {
        return { ok: false, error: 'Unauthorized socket' };
      }
    }
    if (!auth) {
      return { ok: false, error: 'Unauthorized socket' };
    }
    if (!body?.conversationId) {
      return { ok: false, error: 'conversationId is required' };
    }
    if (auth.type === 'operator') {
      await this.authorizationService.assertCanViewConversation(
        auth.userId,
        body.conversationId,
      );
      client.join(`operator:conversation:${body.conversationId}`);
    } else {
      const conversation = await this.conversationRepository.findOne({
        where: {
          id: body.conversationId,
          siteId: auth.siteId,
          deletedAt: IsNull(),
        },
        relations: { visitor: true },
      });
      if (!conversation || conversation.visitor.publicId !== auth.publicId) {
        return { ok: false, error: 'Unauthorized conversation' };
      }
    }
    client.join(`conversation:${body.conversationId}`);
    return { ok: true };
  }

  emitToConversation(conversationId: string, event: string, payload: unknown) {
    this.server.to(`conversation:${conversationId}`).emit(event, payload);
  }

  emitToOperatorsInConversation(
    conversationId: string,
    event: string,
    payload: unknown,
  ) {
    this.server
      .to(`operator:conversation:${conversationId}`)
      .emit(event, payload);
  }

  emitToSite(siteId: string, event: string, payload: unknown) {
    this.server.to(`site:${siteId}`).emit(event, payload);
  }
}

@Module({
  imports: [
    AuthModule,
    ConfigModule,
    AuthorizationModule,
    VisitorSessionsModule,
    TypeOrmModule.forFeature([Conversation]),
  ],
  providers: [RealtimeGateway],
  exports: [RealtimeGateway],
})
export class RealtimeModule {}
