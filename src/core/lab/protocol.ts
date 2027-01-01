import type { Product, Words } from '../manifest';

/** Goes up when an older console could no longer talk with the simulator. New orders and news do not change it. */
export const LAB_PROTOCOL = 1;

export const PAGE_KINDS = ['shop', 'help', 'app', 'blank', 'picture'] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

/** What a person can read WhatsApp on. `plain` is only the screen, without a device around it. */
export const PHONE_KINDS = ['plain', 'iphone', 'iphoneSmall', 'pixel', 'galaxy'] as const;
export type PhoneKind = (typeof PHONE_KINDS)[number];

/** What the simulator is to show. */
export interface Showing {
  product: string;
  part: string;
  /** The language of the made-up page, and of the made-up answers. */
  language: string;
  page: { kind: PageKind; mode: 'light' | 'dark'; picture?: string; /** The phone WhatsApp is shown on. An iPhone in the colors of the page when it is left out. */ phone?: { kind: PhoneKind; mode: 'light' | 'dark' } };
  /** The options of a part that stands on the page. Code is given as text. */
  settings: Record<string, unknown>;
  /** Who is signed in on the made-up page. */
  person?: { id: string; name: string } | null;
  /** What is known of the chosen bot, board and so on, so that the made-up one looks like it. */
  subject?: Record<string, unknown>;
  /** The real API instead of a made-up one. */
  live?: { apiUrl: string; bot: string; publishableKey: string; token?: string; expiresAt?: string } | null;
}

/** A method of the client for a server, with what is given to it. */
export interface Call {
  on: 'bot' | 'client';
  path: string;
  args: unknown[];
  gives: 'value' | 'list' | 'answer' | 'events' | 'nothing';
}

/** One cut of a typeface, as a browser takes it in. */
export interface Letters {
  family: string;
  weight: string;
  range: string;
  bytes: ArrayBuffer;
}

/** From the console to the simulator. */
export type Order =
  | { type: 'show'; showing: Showing }
  /** The typeface of the console, for what is to look the same in both. */
  | { type: 'letters'; family: string; letters: Letters[] }
  | { type: 'act'; act: string; text?: string }
  | { type: 'call'; id: string; call: Call; isDry?: boolean }
  | { type: 'stop'; id: string }
  /** Goes through everything the version promises, or only through the checks with these numbers. With a `speed` it is shown to somebody: 1 is made to be followed, 2 is twice as fast, 0 stands still. */
  | { type: 'check'; id: string; product: Product; speed?: number; language?: string; only?: number[] }
  /** Changes how fast a check goes on. null shows nothing any more and gets to the end as soon as it can. */
  | { type: 'speed'; id: string; speed: number | null }
  | { type: 'answer'; id: string; status: number; headers: [string, string][] }
  | { type: 'piece'; id: string; bytes: Uint8Array }
  | { type: 'end'; id: string; error?: string };

export interface ToldRequest {
  method: string;
  path: string;
  body: unknown;
  headers: Record<string, string>;
}

/** What belongs together in a check, and what all of it is about. */
export interface Chapter {
  name: Words;
  about?: Words;
  checks: { name: Words; about?: Words }[];
}

/** From the simulator to the console. */
export type News =
  | { type: 'ready'; protocol: number; version: string; products: Record<string, string[]>; pages: readonly PageKind[]; phones: readonly PhoneKind[] }
  | { type: 'state'; state: Record<string, unknown> }
  | { type: 'event'; name: string; detail: unknown }
  | { type: 'request'; id: string; request: ToldRequest }
  | { type: 'requested'; id: string; status: number | null; ms: number; answer?: unknown; pieces?: number }
  | { type: 'result'; id: string; kind: 'value' | 'item' | 'done'; value?: unknown }
  | { type: 'result'; id: string; kind: 'failed'; error: { message: string; code?: string; status?: number; detail?: string } }
  | { type: 'result'; id: string; kind: 'request'; requests: ToldRequest[] }
  | { type: 'checking'; id: string; count: number; chapters: Chapter[] }
  /** The check with this number, counted from 0 through all chapters, begins. */
  | { type: 'trying'; id: string; index: number }
  | { type: 'check'; id: string; index: number; check: { group: Words; name: Words; ok: boolean; detail?: string; ms: number } }
  | { type: 'checked'; id: string }
  | { type: 'relay'; id: string; method: string; url: string; headers: [string, string][]; body?: string | [string, FormDataEntryValue][] }
  | { type: 'forget'; id: string }
  | { type: 'link'; href: string }
  | { type: 'problem'; message: string };
