import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

/**
 * Jembatan ke Socket.io: modul mana pun bisa mengirim event ke user tertentu
 * tanpa bergantung pada gateway. Setiap socket bergabung ke room `user:<id>`.
 */
@Injectable()
export class RealtimeService {
  private server: Server | null = null;

  attach(server: Server): void {
    this.server = server;
  }

  toUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  toUsers(userIds: string[], event: string, payload: unknown): void {
    if (!this.server || userIds.length === 0) return;
    this.server.to(userIds.map((id) => `user:${id}`)).emit(event, payload);
  }

  /** Keluarkan semua socket user dari room percakapan (mis. setelah keluar grup). */
  leaveConversation(userId: string, conversationId: string): void {
    this.server?.in(`user:${userId}`).socketsLeave(`conv:${conversationId}`);
  }

  disconnectUser(userId: string): void {
    this.server?.in(`user:${userId}`).disconnectSockets(true);
  }

  disconnectSession(sessionId: string): void {
    this.server?.in(`session:${sessionId}`).disconnectSockets(true);
  }

  disconnectOtherSessions(userId: string, sessionId: string): void {
    this.server?.in(`user:${userId}`).except(`session:${sessionId}`).disconnectSockets(true);
  }
}
