import type { BotHandle, Conversation, Meeting, Message, Ticket, Wizmoni } from '@wizmoni/sdk';
import type { ChatClient, ChatState, WizmoniChatElement, createChat as create } from '@wizmoni/sdk/chat';

interface Member {
  id: string;
  name: string;
  email: string;
  plan: string;
}

interface Asked {
  url: string;
  user: Member;
}

declare global {
  const wizmoni: Wizmoni;
  const bot: BotHandle & string;
  const chat: WizmoniChatElement;
  const client: ChatClient;
  const conversation: Conversation;
  const createChat: typeof create;
  const meeting: Meeting;
  const ticket: Ticket;
  const apiUrl: string;
  const publishableKey: string;
  const to: string;
  const user: Member;
  const order: { id: string };
  const supportCase: { id: number };
  const app: {
    get(path: string, handler: (request: Asked) => Promise<Response>): void;
    post(path: string, handler: (request: Asked, response: { json(body: unknown): void }) => Promise<void>): void;
  };
  const db: { get(name: string): Promise<string | undefined>; set(name: string, value: string): Promise<void>; order(id: string): Promise<{ id: string; phone: string }> };
  function currentUser(request: Request): Promise<Member | null>;
  function tellTheTeam(conversation: Conversation): Promise<void>;
  function sendTemplateInstead(): Promise<void>;
  function archive(message: object): Promise<void>;
  function save(conversation: Conversation, messages: Message[]): Promise<void>;
  function forget(conversationId: string): Promise<void>;
  function addNote(reference: string | null, text: string): Promise<void>;
  function setStatus(reference: string | null, status: string): Promise<void>;
  function createTask(text: string, owner: string, due: string): Promise<void>;
  function track(what: string): void;
  function draw(state: ChatState): void;
  function TeamCard(props: { author: string; text: string }): React.JSX.Element;
}
