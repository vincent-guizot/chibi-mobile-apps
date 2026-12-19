import { Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  MessagesQuery,
  SendMessageInput,
  StartDirectInput,
  type ConversationView,
  type MessageRequestView,
  type MessageView,
  type StartDirectResult,
} from '../../contracts';
import { CurrentUser } from '../../common/auth/decorators';
import type { AuthUser } from '../../common/auth/auth-user';
import { ApiZodBody, ApiZodQuery, ZodBody, ZodPipe, ZodQuery } from '../../common/http/zod';
import { MessagingService } from './messaging.service';

const ReadInput = z.object({ messageId: z.string().regex(/^\d+$/) });

@ApiTags('Chat')
@ApiBearerAuth('access-token')
@Controller()
export class MessagingController {
  constructor(private readonly messaging: MessagingService) {}

  @Get('conversations')
  list(@CurrentUser() user: AuthUser): Promise<ConversationView[]> {
    return this.messaging.conversations(user);
  }

  @Get('conversations/:id')
  one(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<ConversationView> {
    return this.messaging.conversation(id, user);
  }

  @Get('conversations/:id/messages')
  @ApiZodQuery(MessagesQuery)
  messages(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodQuery(MessagesQuery) q: MessagesQuery) {
    return this.messaging.messages(id, user, q);
  }

  @Post('conversations/:id/messages')
  @ApiZodBody(SendMessageInput)
  send(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(SendMessageInput) body: SendMessageInput): Promise<MessageView> {
    return this.messaging.send(id, user, body);
  }

  @Post('conversations/:id/read')
  @HttpCode(200)
  @ApiZodBody(ReadInput)
  read(@CurrentUser() user: AuthUser, @Param('id') id: string, @ZodBody(ReadInput) body: { messageId: string }) {
    return this.messaging.markRead(id, user, body.messageId);
  }

  @Delete('messages/:id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.messaging.deleteMessage(id, user);
  }

  @Post('direct')
  @ApiZodBody(StartDirectInput)
  startDirect(@CurrentUser() user: AuthUser, @ZodBody(StartDirectInput) body: StartDirectInput): Promise<StartDirectResult> {
    return this.messaging.startDirect(user, body);
  }

  @Get('message-requests')
  requests(
    @CurrentUser() user: AuthUser,
    @Query('box', new ZodPipe(z.enum(['incoming', 'sent']).default('incoming'))) box: 'incoming' | 'sent',
  ): Promise<MessageRequestView[]> {
    return this.messaging.requests(user, box);
  }

  @Post('message-requests/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.messaging.respond(id, user, true);
  }

  @Post('message-requests/:id/decline')
  @HttpCode(200)
  decline(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.messaging.respond(id, user, false);
  }
}
