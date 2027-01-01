<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/06-channels.md)
<!-- /nav -->

# WhatsApp, Slack and Google Meet

The same bot can do different things in different places: talk with people on WhatsApp, tell your team in Slack and open tickets there, and listen in a meeting. This page shows each of them from your server.

The channels are set up in the console, under **Channels** of the bot. All examples start from a bot:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();
const bot = wizmoni.bot('YOUR_BOT_ID');
```

`await bot.can('slack', 'ticket')` tells whether a channel is there and what it can do; the abilities are listed with each channel below.

## WhatsApp

Send first, then let the bot talk. When the person answers, the bot goes on by itself, in the same conversation.

```ts
await bot.whatsapp.send('+31612345678', 'Your order is on its way.');
```

The number has its country code. What you send can be more than words:

```ts
await bot.whatsapp.send(to, { type: 'media', media: 'document', url: 'https://shop.example.com/invoice.pdf', filename: 'Invoice 1042.pdf' });

await bot.whatsapp.send(to, {
  type: 'buttons',
  text: 'Is tomorrow a good day for the delivery?',
  buttons: [
    { id: 'yes', label: 'Yes' },
    { id: 'later', label: 'Another day' },
  ],
});

await bot.whatsapp.send(to, {
  type: 'list',
  text: 'When should we come?',
  button: 'Choose a time',
  sections: [{ rows: [{ id: 'am', label: 'Morning', description: '8 to 12' }, { id: 'pm', label: 'Afternoon', description: '12 to 18' }] }],
});

await bot.whatsapp.send(to, { type: 'link', text: 'Follow your parcel', label: 'Open', url: 'https://shop.example.com/track/1042' });
await bot.whatsapp.send(to, { type: 'location', text: 'Where should we bring it?' });
```

### After 24 hours

WhatsApp lets a business write freely for 24 hours after the person last wrote. Later, only a template you had approved gets through, and the SDK says so with `whatsapp_window_closed`.

```ts
import { isApiError } from '@wizmoni/sdk';

const ready = { type: 'template', name: 'order_ready', language: 'en', values: ['1042'] } as const;

try {
  await bot.whatsapp.send(to, 'Your order 1042 is ready.');
} catch (error) {
  if (!isApiError(error, 'whatsapp_window_closed')) throw error;
  await bot.whatsapp.send(to, ready);
}
```

`values` is a list for `{{1}}`, `{{2}}` or an object for named places. The same code comes back when your team answers an older WhatsApp conversation with `conversations.reply`.

A template can also carry a photo, a video, a document, a place or a product on top, the changing part of its buttons, the cards of a carousel and a one-time `code`. Give only what changes; the rest is in the approved template.

```ts
await bot.whatsapp.send(to, {
  type: 'template',
  name: 'order_shipped',
  language: 'en_US',
  values: { first_name: 'Mina', order: '1042' },
  header: { type: 'image', url: 'https://shop.example.com/parcel.jpg' },
  buttons: [{ index: 1, type: 'link', value: 'track/1042' }],
});
```

`index` is the place of the button on the template, from 0. When WhatsApp refuses a template, the message of the error names the reason, such as a missing value or a paused template. If wizmoni may read your [approved templates](https://github.com/ChessWizard/wizmoni/blob/main/docs/en/38-bots.md#whatsapp-templates), it also settles small differences by itself: a list where the template has named places, or `en` where it was approved as `en_US`.

### Did it arrive?

```ts
const { message, conversationId } = await bot.whatsapp.send(to, 'See you tomorrow!');

for await (const event of bot.conversations.follow(conversationId, { after: message.id })) {
  if (event.type === 'message' && event.message.id === message.id) console.log(event.message.delivery);
}
```

`delivery` goes from `sent` to `delivered` and `read`, or to `failed`. For all messages at once, listen to [`message.updated`](05-server.md#events-of-your-bots).

### The conversation

```ts
const conversation = await bot.whatsapp.conversationWith('+31612345678');

if (conversation) {
  await bot.conversations.handOver(conversation.id);
  await bot.conversations.reply(conversation.id, { text: 'Hi, this is Mina from the store.', author: 'Mina' });
}
```

Abilities of the channel: `chat`, `text`, `media`, `buttons`, `list`, `link`, `location`, `template`.

## Slack

### Notices

Words alone are enough. With a title, fields and links, the notice becomes a card:

```ts
const notice = await bot.slack.notify({
  title: 'Nightly import',
  text: 'Reading 48,210 products…',
  tone: 'info',
  fields: [{ label: 'Started by', value: 'the schedule' }],
  links: [{ label: 'Open the log', url: 'https://jobs.example.com/runs/88' }],
});

await bot.slack.update(notice.id, { title: 'Nightly import', text: 'Done in **4 minutes**.', tone: 'success' });
await bot.slack.notify({ replyTo: notice.id, text: '12 products had no price.' });
```

- `tone` colors the card: `neutral`, `info`, `success`, `warning` or `danger`.
- `update` changes a notice in its place instead of writing a second one; `replyTo` writes into its thread.
- `room` is the id of a Slack channel. Left out, the notice goes to the channel you set for the bot in the console. The bot writes only to channels it is allowed to use there.

### Tickets

A ticket is a card in Slack that your team takes, answers and resolves with buttons, and that your code follows.

```ts
const ticket = await bot.tickets.create({
  title: 'The invoice page is empty',
  body: 'Since this morning, `/invoices` shows nothing for **three customers**.',
  priority: 'high',
  requester: { id: user.id, name: user.name, email: user.email },
  fields: [{ label: 'Plan', value: 'Team' }],
  labels: ['billing'],
  reference: `case-${supportCase.id}`,
});

console.log(`#${ticket.number}`, ticket.status);
```

`reference` is your own id. A second ticket with the same one is refused, so nothing is opened twice, and `bot.tickets.find('case-7')` finds it again.

```ts
await bot.tickets.comment(ticket.id, 'Two more customers wrote about this.');
await bot.tickets.update(ticket.id, { priority: 'urgent', assignee: 'Mina' });
await bot.tickets.resolve(ticket.id);

for await (const { source, author, text } of bot.tickets.entries(ticket.id)) console.log(source, author, text);
```

What your team writes under the card comes back to you:

```ts
wizmoni.events.subscribe({
  on: {
    'ticket.commented': ({ ticket, entry }) => {
      if (entry.source === 'slack') return addNote(ticket.reference, `${entry.author}: ${entry.text}`);
    },
    'ticket.updated': ({ ticket }) => setStatus(ticket.reference, ticket.status),
  },
});
```

With `conversationId`, the ticket belongs to a conversation: what the team writes in Slack goes straight to the person, on the site or on WhatsApp.

When the bot hands a conversation on your site to your team, it can open the ticket itself: turn on **Have the bot open a ticket in Slack** in its web chat settings. Your code then only hears of it, as `ticket.created`.

Abilities of the channel: `chat`, `notice`, `ticket`.

## Google Meet

Send the bot to a call, and take the result into your own system:

```ts
const meeting = await bot.meet.join('https://meet.google.com/abc-defg-hij', {
  title: 'Weekly planning',
  joinAt: new Date('2027-01-11T09:00:00Z'),
  mode: 'notes',
});
```

| `mode` | What the bot does |
|---|---|
| `notes` | Listens and writes the notes |
| `chat` | Also answers questions in the chat of the call |
| `voice` | Also speaks |

Without `joinAt` it joins now. `bot.meet.leave(meeting.id)` takes it out again, or calls off a planned one.

```ts
wizmoni.events.subscribe({
  on: {
    'meeting.updated': async ({ meeting }) => {
      if (meeting.report !== 'ready') return;
      const { report, items } = await bot.meet.get(meeting.id);
      console.log(report?.summary, report?.decisions);
      for (const item of items) await createTask(item.text, item.owner, item.due);
    },
  },
});
```

`get()` also carries the transcript, and `bot.meet.check(meeting.id, item.id)` ticks an action item. Without events, `await bot.meet.report(meeting.id)` asks for the notes and waits until they are written.

Abilities of the channel: `join`, `schedule`, `transcript`, `report`, and `speak` when the bot may use its voice.

## All of them together

The channels meet in your code. Here an order gets stuck: your team sees a ticket in Slack, and once they resolve it, the customer hears about it on WhatsApp:

```ts
await bot.tickets.create({
  title: `Order ${order.id} cannot be delivered`,
  priority: 'high',
  requester: { id: user.id, name: user.name },
  reference: `order-${order.id}`,
});

wizmoni.events.subscribe({
  on: {
    'ticket.updated': async ({ ticket }) => {
      if (ticket.status !== 'resolved' || !ticket.reference?.startsWith('order-')) return;
      const { id, phone } = await db.order(ticket.reference.slice(6));
      await bot.whatsapp.send(phone, { type: 'template', name: 'order_solved', language: 'en', values: [id] }, { idempotencyKey: `solved:${ticket.id}` });
    },
  },
});
```

<!-- foot -->
← Previous: [Bots from your server](05-server.md) · [Documentation](../README.md) · Next: [Working on the SDK](../04-development.md) →
<!-- /foot -->
