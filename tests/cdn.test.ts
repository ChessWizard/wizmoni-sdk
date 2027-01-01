// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WizmoniChatElement } from '../src/chat';
import { watchedDemo } from './helpers/demo';
import { freshPage, inside, wait } from './helpers/page';

beforeEach(() => {
  freshPage();
  vi.resetModules();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  document.querySelectorAll('wizmoni-chat').forEach((chat) => (chat).destroy());
  document.querySelectorAll('script').forEach((script) => script.remove());
});

function withScript(attributes: Record<string, string>): void {
  const script = document.createElement('script');
  script.type = 'text/plain';
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  document.head.append(script);
}

describe('the script', () => {
  it('puts the chat on the page that its attributes describe', async () => {
    const demo = watchedDemo();
    vi.stubGlobal('fetch', demo.fetch);
    withScript({ 'data-api-url': demo.server.setup.apiUrl, 'data-bot': 'demo', 'data-publishable-key': 'wzpk_demo', 'data-preset': 'forest', 'data-title': 'Ask Acme' });
    const ready = new Promise((resolve) => document.addEventListener('wizmoni:ready', resolve, { once: true }));
    const { chat, VERSION, createChat } = await import('../src/cdn');
    await ready;
    expect(chat).toBe(document.body.querySelector('wizmoni-chat'));
    const { frame, texts } = inside(chat as WizmoniChatElement);
    await wait(() => expect(frame.dataset.preset).toBe('forest'));
    expect(texts('.names h2')).toEqual(['Ask Acme']);
    expect(VERSION).toMatch(/^\d/);
    expect(typeof createChat).toBe('function');
  });

  it('does not add a second chat when a page loads it twice', async () => {
    const demo = watchedDemo();
    vi.stubGlobal('fetch', demo.fetch);
    withScript({ 'data-api-url': demo.server.setup.apiUrl, 'data-bot': 'demo', 'data-publishable-key': 'wzpk_demo' });
    const first = await import('../src/cdn');
    vi.stubGlobal('Wizmoni', first);
    vi.resetModules();
    const second = await import('../src/cdn');
    expect(second.chat).toBe(first.chat);
    expect(document.querySelectorAll('wizmoni-chat')).toHaveLength(1);
  });

  it('only brings the functions and the tag when it names no bot', async () => {
    withScript({ 'data-publishable-key': 'wzpk_demo' });
    const { chat } = await import('../src/cdn');
    expect(chat).toBeNull();
    expect(document.querySelector('wizmoni-chat')).toBeNull();
    expect(customElements.get('wizmoni-chat')).toBeDefined();
  });
});
