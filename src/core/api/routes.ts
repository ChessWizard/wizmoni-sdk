/** Written by scripts/api-types.mjs from api/openapi.json. Run `npm run api:types` instead of editing it. */
import type { RouteName } from './types';

export interface RouteInfo {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  /** The API carries it out once for each Idempotency-Key, so it may be sent again after a lost connection. */
  once?: boolean;
}

export const SERVER_ROUTES = {
  'key.get': { method: 'GET', path: '/v1/key' },
  'bots.list': { method: 'GET', path: '/v1/bots' },
  'bots.get': { method: 'GET', path: '/v1/bots/{botId}' },
  'bots.ask': { method: 'POST', path: '/v1/bots/{botId}/ask', once: true },
  'sessions.create': { method: 'POST', path: '/v1/bots/{botId}/sessions' },
  'sessions.revoke': { method: 'DELETE', path: '/v1/bots/{botId}/sessions/{sessionId}' },
  'sessions.revokeUser': { method: 'DELETE', path: '/v1/bots/{botId}/users/{userId}/sessions' },
  'conversations.list': { method: 'GET', path: '/v1/bots/{botId}/conversations' },
  'conversations.export': { method: 'GET', path: '/v1/bots/{botId}/conversations/export' },
  'conversations.get': { method: 'GET', path: '/v1/bots/{botId}/conversations/{conversationId}' },
  'conversations.update': { method: 'PATCH', path: '/v1/bots/{botId}/conversations/{conversationId}' },
  'conversations.delete': { method: 'DELETE', path: '/v1/bots/{botId}/conversations/{conversationId}' },
  'conversations.messages': { method: 'GET', path: '/v1/bots/{botId}/conversations/{conversationId}/messages' },
  'conversations.reply': { method: 'POST', path: '/v1/bots/{botId}/conversations/{conversationId}/messages', once: true },
  'conversations.listen': { method: 'GET', path: '/v1/bots/{botId}/conversations/{conversationId}/events' },
  'contacts.delete': { method: 'DELETE', path: '/v1/bots/{botId}/contacts/{contactId}' },
  'storage.get': { method: 'GET', path: '/v1/bots/{botId}/storage' },
  'storage.update': { method: 'PATCH', path: '/v1/bots/{botId}/storage' },
  'whatsapp.send': { method: 'POST', path: '/v1/bots/{botId}/whatsapp/messages', once: true },
  'slack.post': { method: 'POST', path: '/v1/bots/{botId}/slack/messages', once: true },
  'slack.update': { method: 'PATCH', path: '/v1/bots/{botId}/slack/messages/{noticeId}' },
  'tickets.list': { method: 'GET', path: '/v1/bots/{botId}/tickets' },
  'tickets.create': { method: 'POST', path: '/v1/bots/{botId}/tickets', once: true },
  'tickets.get': { method: 'GET', path: '/v1/bots/{botId}/tickets/{ticketId}' },
  'tickets.update': { method: 'PATCH', path: '/v1/bots/{botId}/tickets/{ticketId}' },
  'tickets.entries': { method: 'GET', path: '/v1/bots/{botId}/tickets/{ticketId}/entries' },
  'tickets.comment': { method: 'POST', path: '/v1/bots/{botId}/tickets/{ticketId}/entries', once: true },
  'meetings.list': { method: 'GET', path: '/v1/bots/{botId}/meetings' },
  'meetings.create': { method: 'POST', path: '/v1/bots/{botId}/meetings', once: true },
  'meetings.get': { method: 'GET', path: '/v1/bots/{botId}/meetings/{meetingId}' },
  'meetings.leave': { method: 'POST', path: '/v1/bots/{botId}/meetings/{meetingId}/leave' },
  'meetings.report': { method: 'POST', path: '/v1/bots/{botId}/meetings/{meetingId}/report', once: true },
  'meetings.item': { method: 'PATCH', path: '/v1/bots/{botId}/meetings/{meetingId}/items/{itemId}' },
  'events.list': { method: 'GET', path: '/v1/events' },
  'events.listen': { method: 'GET', path: '/v1/events/stream' },
} as const satisfies Partial<Record<RouteName, RouteInfo>>;

export const CHAT_ROUTES = {
  'chat.config': { method: 'GET', path: '/v1/chat/{botId}/config' },
  'chat.start': { method: 'POST', path: '/v1/chat/{botId}/sessions' },
  'chat.session': { method: 'GET', path: '/v1/chat/session' },
  'chat.end': { method: 'DELETE', path: '/v1/chat/session' },
  'chat.renew': { method: 'POST', path: '/v1/chat/session/renew' },
  'chat.conversations': { method: 'GET', path: '/v1/chat/conversations' },
  'chat.messages': { method: 'GET', path: '/v1/chat/conversations/{conversationId}/messages' },
  'chat.send': { method: 'POST', path: '/v1/chat/messages' },
  'chat.listen': { method: 'GET', path: '/v1/chat/conversations/{conversationId}/events' },
  'chat.person': { method: 'POST', path: '/v1/chat/conversations/{conversationId}/person' },
  'chat.close': { method: 'POST', path: '/v1/chat/conversations/{conversationId}/close' },
  'chat.rate': { method: 'POST', path: '/v1/chat/messages/{messageId}/rating' },
  'chat.file': { method: 'GET', path: '/v1/chat/files/{fileId}' },
} as const satisfies Partial<Record<RouteName, RouteInfo>>;
