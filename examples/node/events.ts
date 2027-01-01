import { readFile, writeFile } from 'node:fs/promises';
import { Wizmoni } from '@wizmoni/sdk';

const CURSOR = 'cursor.txt';

const wizmoni = new Wizmoni();
const bot = wizmoni.bot(process.env.WIZMONI_BOT ?? '');
const after = await readFile(CURSOR, 'utf8').catch(() => undefined);

const subscription = wizmoni.events.subscribe({
  bot: bot.id,
  after,
  onCursor: (cursor) => writeFile(CURSOR, cursor),
  on: {
    'message.created': ({ message }) => {
      if (message.role === 'user') console.log(`${message.author || 'A visitor'} wrote: ${message.text}`);
    },
    'message.updated': ({ message }) => {
      if (message.delivery) console.log(`Message ${message.id} is ${message.delivery}`);
    },
    'conversation.updated': ({ conversation }) => {
      if (conversation.status === 'handoff') console.log(`${conversation.contact.name || 'A visitor'} waits for a person: ${conversation.title}`);
    },
    'ticket.created': ({ ticket }) => console.log(`Ticket #${ticket.number} is open: ${ticket.title}`),
    'ticket.commented': ({ ticket, entry }) => console.log(`#${ticket.number} ${entry.author}: ${entry.text}`),
    'meeting.updated': async ({ meeting }) => {
      if (meeting.report !== 'ready') return;
      const { report, items } = await bot.meet.get(meeting.id);
      console.log(`${meeting.title}: ${report?.summary ?? ''}`);
      if (!(await bot.can('slack', 'ticket'))) return;
      for (const { id, text, owner } of items) {
        const reference = `item-${id}`;
        if (!(await bot.tickets.find(reference))) await bot.tickets.create({ title: text, fields: owner ? [{ label: 'Owner', value: owner }] : [], reference });
      }
    },
  },
});

process.once('SIGINT', () => subscription.close());
process.once('SIGTERM', () => subscription.close());

console.log(after ? 'Going on where it stopped. Ctrl C ends it.' : 'Waiting for what happens from now on. Ctrl C ends it.');
await subscription.done;
