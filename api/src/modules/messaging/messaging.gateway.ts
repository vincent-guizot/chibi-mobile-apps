import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthUserLoader } from '../../common/auth/auth-user.loader';
import { RealtimeService } from '../../common/realtime/realtime.service';
import { AppConfig } from '../../common/config/app-config.service';
import type { AuthUser } from '../../common/auth/auth-user';
import { MessagingService } from './messaging.service';

/**
 * Socket.io hanya untuk menerima event realtime (pesan baru, dibaca, notifikasi, typing).
 * Pengiriman pesan tetap lewat REST supaya tervalidasi, idempoten, dan tercatat.
 * Handshake wajib membawa access token: io(url, { auth: { token } }).
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class MessagingGateway implements OnGatewayInit, OnGatewayConnection {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger('Realtime');

  constructor(
    private readonly loader: AuthUserLoader,
    private readonly realtime: RealtimeService,
    private readonly messaging: MessagingService,
    private readonly config: AppConfig,
  ) {}

  afterInit(server: Server): void {
    this.realtime.attach(server);
    const origins = this.config.corsOrigins;
    server.use(async (socket, next) => {
      try {
        const origin = socket.handshake.headers.origin;
        if (origin && !origins.includes(origin)) return next(new Error('ORIGIN_NOT_ALLOWED'));
        const token = (socket.handshake.auth as { token?: string })?.token;
        if (!token) return next(new Error('AUTH_REQUIRED'));
        socket.data.user = await this.loader.fromToken(token);
        next();
      } catch {
        next(new Error('AUTH_INVALID'));
      }
    });
  }

  async handleConnection(socket: Socket): Promise<void> {
    const user = socket.data.user as AuthUser | undefined;
    if (!user) return void socket.disconnect(true);
    await socket.join([`user:${user.id}`, `session:${user.sessionId}`]);
  }

  @SubscribeMessage('typing')
  async typing(@ConnectedSocket() socket: Socket, @MessageBody() data: { conversationId?: string; isTyping?: boolean }): Promise<void> {
    const user = socket.data.user as AuthUser;
    if (!data?.conversationId) return;
    try {
      await this.messaging.access(data.conversationId, user);
      const members = await this.messaging.memberIds(data.conversationId);
      this.realtime.toUsers(
        members.filter((m) => m !== user.id),
        'typing',
        { conversationId: data.conversationId, userId: user.id, displayName: user.displayName, isTyping: data.isTyping !== false },
      );
    } catch {
      this.logger.debug(`typing ditolak untuk ${user.id}`);
    }
  }
}
