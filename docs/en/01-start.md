<!-- nav -->
[wizmoni SDK](../../README.md) · [Documentation](README.md) · [Türkçe](../tr/01-start.md)
<!-- /nav -->

# Getting started

What wizmoni can do on your server, your own software can use as well: one package, one address and keys that you control.

## How it works

Your [wizmoni](https://github.com/ChessWizard/wizmoni) stays where the work is done and where the data is. Beside its console runs an API server, and the SDK talks to that, from a page or from a server:

```
your page    ── publishable key ──┐
                                  ├──►  the API server of your wizmoni
your server  ── secret key ───────┘
```

Nothing stands in between. There is no account with us, no telemetry and no other server.

## The sections

Each feature of wizmoni that can be used from outside is a section of the SDK, with pages of its own here and a studio of its own in the console:

| Section | What it brings to your software |
|---|---|
| [Bots](bots/01-overview.md) | A chat on your site, answers in your own code, messages on WhatsApp, notices and tickets in Slack, notes from Google Meet, and every conversation as it happens |

Bots are the first section. Others arrive with new versions of the SDK, and everything on this page stays the same for them: the package, the client, the keys and the errors. What you set up once, you set up for all of them.

## What you need

- A wizmoni you can reach, version 0.1.0-beta.20 or newer.
- Its API server. Set `WIZMONI_API=on` in the `.env` of wizmoni and start it again; **Settings → API** then says **Running**.

No wizmoni at hand? The [demo](#try-it-without-wizmoni) needs none.

## First steps

**1. Make a key** under **Settings → API → New key**. A publishable key belongs in a page, a secret key on a server; [Security and privacy](03-security.md#the-two-keys) tells them apart.

**2. Install the package:**

```bash
npm install @wizmoni/sdk
```

**3. Say hello.** This asks wizmoni what your secret key may do:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.example.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});

const key = await wizmoni.key();
console.log(`${key.name} may do: ${key.scopes.join(', ')}`);
```

From here, go on with a section, such as [Bots](bots/01-overview.md), or read more about the client [on your server](02-server.md). A page needs no server at all: [a chat on your site](bots/01-overview.md#a-chat-on-your-site) is one script tag.

## Let the console write it

The **SDK** page of the console has every section in it. Choose a part, set it up beside a sample page, a phone or a channel, and take finished files for what you build with: HTML, React, Next.js, Vue.js and more for pages, Node.js, Python, PHP, Go, C#, Java and Ruby for servers, with your address and your keys in them. You can also describe what you want, and Claude sets it up.

## What is in the package

One package, several doors. Import only the one you need; the rest never reaches your page.

| Import | For | Runs in |
|---|---|---|
| `@wizmoni/sdk` | The client for a server, for every section | A server |
| `@wizmoni/sdk/chat` | Bots: `createChat()`, and `ChatClient` for a chat you draw yourself | A page |
| `@wizmoni/sdk/element` | Bots: the tag `<wizmoni-chat>` | A page |
| `@wizmoni/sdk/react` | Bots: `<WizmoniChat>` and `useChat()` | React 18 or newer |
| `@wizmoni/sdk/demo` | A made-up wizmoni for designing, screenshots and your tests | Both |
| `dist/cdn/chat.js` | Everything for a page, in one file | A `<script>` tag |

It works with `import` and `require`, in every bundler, and brings its own types. It has no dependencies.

- **On a server:** Node.js 20 or newer. The client uses only `fetch` and other web standards, nothing of Node.js itself.
- **In a page:** Chrome and Edge from 111, Safari from 16.2, Firefox from 113.

## Try it without wizmoni

`DemoServer` is a made-up wizmoni that lives in memory. Your code talks to it as to a real one, and no request leaves your computer:

```ts
import { Wizmoni } from '@wizmoni/sdk';
import { DemoServer } from '@wizmoni/sdk/demo';

const wizmoni = new Wizmoni(new DemoServer().server);

for (const bot of await wizmoni.bots.list()) console.log(bot.name);
```

For a page, `createDemo()` does the same for the chat:

```ts
import { createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';

createChat({ ...createDemo(), preset: 'candy', layout: 'popup' });
```

The [examples](../../examples/README.md) go on from there: small programs to copy, the shop [Acme](../../examples/README.md#acme) that uses all of the SDK, and a gallery of every theme and layout.

<!-- foot -->
[Documentation](README.md) · Next: [On your server](02-server.md) →
<!-- /foot -->
