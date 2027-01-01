import { describe, expect, it } from 'vitest';
import { ChatClient } from '../src/chat';
import type { DemoOptions } from '../src/demo';
import { DemoServer } from '../src/demo';
import type { BotEvent } from '../src/index';
import { Wizmoni } from '../src/index';

function shop(options: DemoOptions = {}) {
  const demo = new DemoServer({ thinkMs: 0, wordMs: 0, person: null, ...options });
  const wizmoni = new Wizmoni({ ...demo.server, maxRetries: 0 });
  return { demo, wizmoni, bot: wizmoni.bot(demo.config.bot.id) };
}

async function until<T>(look: () => T | undefined | null | false | Promise<T | undefined | null | false>): Promise<T> {
  for (let tries = 0; tries < 400; tries += 1) {
    const found = await look();
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('It never came.');
}

describe('the demo of a server', () => {
  it('begins with a small shop: conversations, a ticket and a meeting', async () => {
    const { bot, wizmoni } = shop({ language: 'tr', name: 'Asistan' });
    expect((await wizmoni.bots.list()).map((item) => item.name)).toEqual(['Asistan']);
    expect((await bot.conversations.list()).items.map((item) => [item.id, item.channel, item.status])).toEqual([['c_order', 'whatsapp', 'open'], ['c_invoice', 'web', 'handoff']]);
    expect(await bot.tickets.get('t_invoice')).toMatchObject({ number: 17, status: 'in_progress', conversationId: 'c_invoice' });
    expect((await bot.meet.get('g_weekly')).report?.summary).toBeTruthy();
    expect(await bot.can('whatsapp', 'buttons')).toBe(true);
    expect(await bot.can('slack', 'transcript')).toBe(false);
  });

  it('answers a question at once and word by word', async () => {
    const { bot } = shop();
    expect((await bot.ask('What does it cost?')).text).toContain('two plans');
    let text = '';
    for await (const event of bot.stream('What does it cost?')) if (event.type === 'delta') text += event.text;
    expect(text).toContain('two plans');
    await expect(bot.ask(' ')).rejects.toMatchObject({ code: 'invalid_parameter' });
  });

  it('sends on WhatsApp while the window is open, and keeps what was sent', async () => {
    const { bot, demo } = shop();
    const sent = await bot.whatsapp.send('+31612345678', { type: 'buttons', text: 'Is tomorrow fine?', buttons: [{ id: 'yes', label: 'Yes' }] });
    expect(sent).toMatchObject({ conversationId: 'c_order', message: { delivery: 'sent' } });
    expect(demo.desk.contents.get(sent.message.id)).toMatchObject({ type: 'buttons' });
    await until(async () => (await bot.conversations.messages('c_order').all()).at(-1)?.delivery === 'read');
    await expect(bot.whatsapp.send('+4915112345678', 'Hello')).rejects.toMatchObject({ code: 'whatsapp_window_closed', status: 409 });
    expect(await bot.whatsapp.send('+4915112345678', { type: 'template', name: 'order_ready', language: 'en', preview: 'Your order is ready.' })).toMatchObject({ message: { text: 'Your order is ready.' } });
    demo.desk.personWrites('c_order', 'What does it cost?');
    await until(async () => (await bot.conversations.messages('c_order').all()).at(-1)?.text.includes('two plans'));
  });

  it('keeps notices and tickets, and lets the team answer under them', async () => {
    const { bot, demo } = shop();
    const notice = await bot.slack.notify({ title: 'Nightly import', text: 'Reading…', tone: 'info' });
    await bot.slack.update(notice.id, { title: 'Nightly import', text: 'Done', tone: 'success' });
    expect(demo.desk.notices).toEqual([expect.objectContaining({ edited: true, content: expect.objectContaining({ text: 'Done' }) as object })]);
    const ticket = await bot.tickets.create({ title: 'The export is empty', reference: 'case-9', conversationId: 'c_order' });
    await expect(bot.tickets.create({ title: 'Again', reference: 'case-9' })).rejects.toMatchObject({ code: 'reference_taken' });
    expect((await bot.tickets.find('case-9'))?.id).toBe(ticket.id);
    demo.desk.teamComments(ticket.id, 'It is back.');
    demo.desk.teamMoves(ticket.id, 'resolved');
    expect((await bot.tickets.get(ticket.id)).resolvedAt).toBeTruthy();
    expect((await bot.tickets.entries(ticket.id).all()).map((entry) => entry.text)).toEqual(['It is back.', 'resolved']);
    expect((await bot.conversations.messages('c_order').all()).at(-1)).toMatchObject({ role: 'agent', author: 'Mina', text: 'It is back.' });
  });

  it('goes to a call and writes its notes', async () => {
    const { bot, demo } = shop();
    await expect(bot.meet.join('https://example.com/call')).rejects.toMatchObject({ code: 'invalid_parameter' });
    const planned = await bot.meet.join('https://meet.google.com/abc-defg-hij', { joinAt: new Date(Date.now() + 3_600_000) });
    expect(planned.status).toBe('scheduled');
    const meeting = await bot.meet.join('https://meet.google.com/abc-defg-hij', { title: 'Lamps' });
    await until(() => demo.desk.meetings.get(meeting.id)?.report);
    const { report, items, transcript } = await bot.meet.report(meeting.id);
    expect(report?.decisions.length).toBeGreaterThan(0);
    expect(transcript.length).toBeGreaterThan(3);
    await bot.meet.check(meeting.id, items[0]?.id ?? '');
    expect((await bot.meet.get(meeting.id)).items[0]?.done).toBe(true);
  });

  it('tells of everything that happens, and what was missed', async () => {
    const { bot, demo, wizmoni } = shop();
    const { cursor } = await wizmoni.events.list();
    const heard: BotEvent['type'][] = [];
    const control = new AbortController();
    const listening = (async () => {
      for await (const event of wizmoni.events.stream({ signal: control.signal })) heard.push(event.type);
    })().catch(() => undefined);
    await until(async () => {
      demo.desk.personWrites('c_order', 'Hello');
      return heard.includes('message.created');
    });
    await bot.conversations.close('c_invoice');
    await until(() => heard.includes('conversation.updated'));
    control.abort();
    await listening;
    const missed = await wizmoni.events.list({ after: cursor, types: ['conversation.updated'] });
    expect(missed.items.map((event) => event.type)).toContain('conversation.updated');
  });

  it('lets a page in with a session of the server, until it is closed', async () => {
    const { bot, demo } = shop();
    const { id, token } = await bot.sessions.create({ user: { id: 'user-7', name: 'Wizard' } });
    const client = new ChatClient({ ...demo.setup, remember: false, getSession: () => ({ token }) });
    await client.load();
    expect(client.getState()).toMatchObject({ phase: 'ready', signedIn: true });
    await bot.sessions.revoke(id);
    await expect(bot.sessions.revoke(id)).rejects.toMatchObject({ code: 'session_not_found' });
    expect(await bot.sessions.revokeUser('user-42')).toBe(1);
  });

  it('forgets a person with everything about them', async () => {
    const { bot } = shop();
    expect(await bot.contacts.delete('user-42', { tickets: true })).toMatchObject({ conversations: 1, tickets: 1 });
    await expect(bot.tickets.get('t_invoice')).rejects.toMatchObject({ code: 'ticket_not_found' });
    expect((await bot.storage.get()).held.conversations).toBe(1);
  });
});
