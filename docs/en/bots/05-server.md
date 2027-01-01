<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/05-server.md)
<!-- /nav -->

# Bots from your server

Ask a bot, read and answer its conversations, and follow what happens. All of it starts from the [client](../02-server.md) and one bot:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();
const bot = wizmoni.bot('YOUR_BOT_ID');

if (await bot.can('whatsapp', 'template')) {
  console.log('This bot can send WhatsApp templates.');
}
```

## Ask

```ts
const answer = await bot.ask('Is the blue lamp in stock?', {
  user: { id: 'u_1042', name: 'Lee' },
  attributes: { plan: 'team', country: 'NL' },
  length: 'short',
});

console.log(answer.text, answer.sources, answer.handedOff);
```

The bot answers with its own identity, knowledge and limits, as on any other channel. `attributes` are facts it may use, and `user` counts the question towards that person's daily limit. `text` is Markdown.

A question may be as long as the model of the bot can read, up to 2,500,000 characters. One that is too long for it is refused with the code `too_large`, and `detail` says by how much.

### Word by word

`stream()` gives the answer while it is written:

```ts
for await (const words of bot.stream('Tell me about the lamps').text()) {
  process.stdout.write(words);
}
```

Loop over the stream itself to see every step, or send it on to a browser:

```ts
app.get('/ask', async (request) => {
  const stream = bot.stream(new URL(request.url).searchParams.get('q') ?? '');
  return new Response(stream.toReadableStream(), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
});
```

`await stream.answer()` returns the finished answer with its sources.

### Several questions in a row

A single question knows nothing of the one before. `talk()` remembers:

```ts
const talk = bot.talk({ user: { id: 'u_1042' } });

await talk.ask('Which lamps are under $100?');
const second = await talk.ask('And which of them can be dimmed?');
```

This memory lives in your program and holds the last 200 questions with their answers. When the model cannot read all of it at once, wizmoni leaves out the oldest. For conversations that wizmoni keeps, use the [web chat](02-web-chat.md) or a channel.

## Conversations

Everything people write to the bot, on every channel:

```ts
for await (const conversation of bot.conversations.list({ status: 'handoff' })) {
  console.log(conversation.channel, conversation.contact.name, conversation.title);
}
```

```ts
const messages = await bot.conversations.messages(conversation.id).all();

await bot.conversations.handOver(conversation.id);
await bot.conversations.reply(conversation.id, { text: 'Your lamp is on its way.', author: 'Mina' });
await bot.conversations.reopen(conversation.id);
await bot.conversations.close(conversation.id);
await bot.conversations.delete(conversation.id);
```

- `handOver` stops the bot and leaves the person to your team; `reopen` lets it answer again.
- `reply` writes as a person of your team, on the channel the conversation is on.
- `delete` removes the conversation and its messages for good.

`follow()` tells what happens in one conversation, live:

```ts
for await (const event of bot.conversations.follow(conversation.id)) {
  if (event.type === 'message') console.log(event.message.role, event.message.text);
}
```

### Your own copy

`export()` reads whole conversations with every message, also the ones that are only in a database of your own:

```ts
for await (const { conversation, messages } of bot.conversations.export({ from: new Date('2026-01-01') })) {
  await save(conversation, messages);
}
```

One request brings all of them, as fast as your loop takes them. When it breaks off it throws, so you never take a part for all of it; start it again then. `channel`, `status`, `contact`, `search`, `from` and `to` narrow it down, as they do in `list()`.

To keep the copy up to date, follow the [events](#events-of-your-bots): `message.created` brings what is new, and `conversation.deleted` says what to delete on your side.

```ts
wizmoni.events.subscribe({
  on: {
    'message.created': ({ conversation, message }) => save(conversation, [message]),
    'conversation.deleted': ({ conversationId }) => forget(conversationId),
  },
});
```

### How long they are kept

This is set on the **Storage** tab of the bot ([Storage](https://github.com/ChessWizard/wizmoni/blob/main/docs/en/38-bots.md#storage)). Your server can read and change it with the permissions `storage:read` and `storage:write`:

```ts
const storage = await bot.storage.get();
console.log(storage.keep, storage.days, storage.held.messages, storage.database?.name);

await bot.storage.update({ days: 365, mask: true });
```

| Setting | What it does |
|---|---|
| `keep` | `'all'` keeps conversations, `'needed'` deletes their messages once the person has been quiet for `quietHours` |
| `days` | Deletes messages older than this many days; `0` keeps them always |
| `mask` | Hides card and account numbers, national ids and passwords before a message is stored |
| `databaseId` | The database of your own that keeps them, one of `storage.databases`; `null` keeps them only in wizmoni |
| `localDays` | With a database of your own: how many days of messages wizmoni holds as well |

Keeping less deletes what is no longer kept within minutes, for good. Databases are connected in the console, because that needs their password.

### Deleting a person

```ts
const gone = await bot.contacts.delete('+31 6 1234 5678', { tickets: true });
console.log(gone.conversations, gone.tickets);
```

This deletes everything the bot knows about somebody, also in a database of your own: conversations and files, what they answered in flows, and open chats. On WhatsApp give the phone number, on the web the id of your own user. `tickets: true` deletes the tickets opened for them too and needs the permission `tickets:write`.

## Events of your bots

How to subscribe, and how to miss nothing, is in [Events](../02-server.md#events). These are the ones of your bots:

```ts
const subscription = wizmoni.events.subscribe({
  on: {
    'conversation.updated': async ({ conversation }) => {
      if (conversation.status === 'handoff') await tellTheTeam(conversation);
    },
    'ticket.updated': ({ ticket }) => console.log(ticket.number, ticket.status, ticket.assignee),
    'meeting.updated': ({ meeting }) => console.log(meeting.title, meeting.status),
  },
});

process.once('SIGTERM', () => subscription.close());
await subscription.done;
```

| Event | When |
|---|---|
| `message.created` | Somebody wrote: a person, the bot or your team |
| `message.updated` | A WhatsApp message was delivered, read or failed, or an answer was rated |
| `conversation.updated` | A conversation went to the team, came back or ended |
| `conversation.deleted` | Somebody deleted a conversation, or it was kept as long as the bot keeps them |
| `ticket.created`, `ticket.updated`, `ticket.commented` | A ticket was opened, taken, resolved or answered |
| `meeting.updated` | The bot joined or left a call, or the notes are ready |

The key needs the permission `events:read`, and for each event the one to read what it is about: `conversations:read`, `tickets:read` or `meetings:read`.

## Testing your code

`DemoServer` is a made-up wizmoni that lives in memory and knows every call of your bots, so your code runs without a wizmoni and without a key:

```ts
import { Wizmoni } from '@wizmoni/sdk';
import { DemoServer } from '@wizmoni/sdk/demo';

const demo = new DemoServer({ answer: ({ text }) => (text.includes('hours') ? 'We are open from 9 to 18.' : 'Let me ask the team.') });
const bot = new Wizmoni(demo.server).bot('demo');

const answer = await bot.ask('What are your opening hours?');
const ticket = await bot.tickets.create({ title: 'The invoice page is empty', reference: 'case-12' });
demo.desk.teamComments(ticket.id, 'Found it, fixed tonight.');
```

`demo.desk` plays everybody else: `personWrites()` is a customer on WhatsApp or on your site, `teamComments()` and `teamMoves()` are your team in Slack, and `endCall()` ends a meeting. All of it arrives as [events](#events-of-your-bots), so you can test what listens to them as well.

To decide every answer yourself, [pass your own `fetch`](../02-server.md#in-your-tests).

<!-- foot -->
← Previous: [React and other frameworks](04-react.md) · [Documentation](../README.md) · Next: [WhatsApp, Slack and Google Meet](06-channels.md) →
<!-- /foot -->
