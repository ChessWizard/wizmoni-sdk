<!-- nav -->
[wizmoni SDK](../../README.md) · [Documentation](README.md) · [Türkçe](../tr/02-server.md)
<!-- /nav -->

# On your server

One client for everything wizmoni can do from outside. It holds the secret key, so it belongs on a server and never in a page.

## The client

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.example.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});
```

Make one and share it. Every option can stay out when the environment says it:

| Option | Environment | Left out |
|---|---|---|
| `apiUrl` | `WIZMONI_API_URL` | Needed |
| `secretKey` | `WIZMONI_SECRET_KEY` | Needed |
| `publishableKey` | `WIZMONI_PUBLISHABLE_KEY` | Only needed for [chat sessions](bots/02-web-chat.md#people-you-have-signed-in) |
| `timeoutMs` | | One minute for one try, three for a question |
| `maxRetries` | | 2 |
| `fetch` | | The one of the runtime |

A missing address or key is reported at the first call, so a build can load your code without them.

## What hangs on it

Every section has its own place on the client. What it does is on its pages; how it behaves is the same everywhere and is on this one.

| On the client | What it is for |
|---|---|
| `wizmoni.key()` | What the key may do, and the version of wizmoni |
| `wizmoni.bots.list()`, `wizmoni.bot(id)` | The bots your key reaches, and everything one of them can do ([Bots](bots/05-server.md)) |
| `wizmoni.sessions` | Who is signed in on your site ([Signed-in people](bots/02-web-chat.md#people-you-have-signed-in)) |
| `wizmoni.events` | What happens in wizmoni, as it happens ([Events](#events)) |

`wizmoni.bot(id)` sends nothing, so call it wherever you need it.

## Lists

A list is read as you use it. `await` gives the first page, `for await` goes through all of them, and `.all(100)` collects up to a hundred:

```ts
const first = await bot.conversations.list();
const hundred = await bot.conversations.list().all(100);

for await (const conversation of bot.conversations.list()) console.log(conversation.title);
```

## Events

What happens in wizmoni, as it happens. There is no webhook to publish: your program calls out and keeps the line open.

```ts
const subscription = wizmoni.events.subscribe({
  on: {
    'message.created': ({ message }) => console.log(message.text),
    'ticket.updated': ({ ticket }) => console.log(ticket.number, ticket.status),
  },
});

process.once('SIGTERM', () => subscription.close());
await subscription.done;
```

Each section has events of its own; those of the bots are in [Events of your bots](bots/05-server.md#events-of-your-bots). The key needs the permission `events:read`, and for each event the one to read what it is about.

**Missing nothing.** The line reconnects by itself and goes on where it was. To go on after your program was away, keep the cursor and pass it back; events are kept for seven days.

```ts
wizmoni.events.subscribe({
  after: await db.get('cursor'),
  onCursor: (cursor) => db.set('cursor', cursor),
  on: { 'message.created': ({ message }) => archive(message) },
});
```

Handlers run one after another, and `onCursor` is called after each. An event may arrive twice when your program stops in between, so let a handler do the same thing twice without harm; `event.id` helps. `wizmoni.events.stream()` gives the same as a loop, `wizmoni.events.list()` one page; without `types` both bring every event the key may read.

## When something goes wrong

Everything the SDK throws is a `WizmoniError`. Ask by `code`, which never changes, not by the message:

```ts
import { isApiError, isConnectionError } from '@wizmoni/sdk';

try {
  await bot.whatsapp.send('+31612345678', 'Your order is ready.');
} catch (error) {
  if (isApiError(error, 'whatsapp_window_closed')) await sendTemplateInstead();
  else if (isApiError(error, 'rate_limited')) console.log(`Again in ${error.retryAfter} seconds`);
  else if (isConnectionError(error)) console.log('wizmoni was not reached');
  else throw error;
}
```

An API error also carries `status`, `type`, `param` (what in the request it is about), `detail` (what Slack or WhatsApp said) and `requestId`, which leads to the line in the log of wizmoni. The list of codes is in the types and in the [OpenAPI file](../../api/openapi.json).

### What is repeated by itself

The client waits and tries again when that may help: after a broken connection, when wizmoni is restarting, and when a limit was reached, for as long as `Retry-After` says. It never waits longer than 30 seconds; then you get the error.

**Nothing is sent twice.** A request that sends or opens something carries an id, and wizmoni carries out one id once. To be sure across a restart of your own program, give the id yourself:

```ts
await bot.whatsapp.send('+31612345678', 'Your order is ready.', { idempotencyKey: `ready:${order.id}` });
```

Within a day, the same key gives the first answer again.

### Stopping and waiting

Every call takes `signal`, `timeoutMs` and `maxRetries`:

```ts
const answer = await bot.ask('A long question', { signal: AbortSignal.timeout(20_000), maxRetries: 0 });
```

## In your tests

`DemoServer` from `@wizmoni/sdk/demo` is a made-up wizmoni that lives in memory and knows every call, so your code runs without a wizmoni and without a key. What it can play for a section is on the pages of that section, for bots in [Testing your code](bots/05-server.md#testing-your-code).

To decide every answer yourself, pass your own `fetch`. No request leaves your computer:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.test',
  secretKey: 'wzsk_test',
  fetch: async () => Response.json({ text: 'Two days.', handedOff: false, handoffReason: null, sources: [], usage: { model: null, inputTokens: 0, outputTokens: 0, milliseconds: 1 } }),
});
```

<!-- foot -->
← Previous: [Getting started](01-start.md) · [Documentation](README.md) · Next: [Security and privacy](03-security.md) →
<!-- /foot -->
