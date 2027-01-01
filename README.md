# <img src="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/icon.png" alt="" width="34" align="top"> wizmoni SDK

**Set it up in wizmoni. Ship it in your own product. Make it unmistakably yours.**

[wizmoni](https://github.com/ChessWizard/wizmoni) is the open source control room you run on your own server. This SDK takes what it can do out of the console and into everything you build: your site, your app, your backend and the tools your team already works in. You set something up once, and your own code uses it, listens to it, adds to it and gives it your face.

It is made of **sections**, one for each feature of wizmoni you can use from outside. **Bots** are the first: a chat that looks like your site, answers inside your own software, WhatsApp, Slack and Google Meet from your server.

**Works with** a plain script tag, npm, React, Next.js, Vue, Svelte, Angular and Node.js. Typed from end to end, no dependencies, and it talks to your own wizmoni and nobody else.

[![CI](https://github.com/ChessWizard/wizmoni-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/ChessWizard/wizmoni-sdk/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40wizmoni%2Fsdk?logo=npm)](https://www.npmjs.com/package/@wizmoni/sdk)
[![Types](https://img.shields.io/npm/types/%40wizmoni%2Fsdk?logo=typescript&logoColor=white)](https://www.npmjs.com/package/@wizmoni/sdk)
[![No dependencies](https://img.shields.io/badge/dependencies-0-2ea44f)](package.json)
[![License](https://img.shields.io/github/license/ChessWizard/wizmoni-sdk)](LICENSE)

[**Try it live**](https://chesswizard.github.io/wizmoni-sdk/) · [Start](#start) · [Sections](#sections) · [Bots](#bots) · [In the package](#in-the-package) · [Documentation](docs/en/README.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Türkçe](README.tr.md)

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/sdk-en-dark.gif"><img alt="A few lines of code and what comes of them: a chat on a shop page, a WhatsApp message on a phone, a ticket in Slack, and the events that come back" src="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/sdk-en.gif"></picture>

## Start

```bash
npm install @wizmoni/sdk
```

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({ apiUrl: 'https://wizmoni.example.com', secretKey: process.env.WIZMONI_SECRET_KEY });
```

That is the whole setup on a server, for every section. In a page, one script tag is enough and no server is needed. Keys are made in the console under **Settings → API**.

**Let the console write it.** The **SDK** page of wizmoni shows every section on sample pages, phones and channels. Set a part up there or tell Claude what you want, try it as it will be, and take finished files for what you build with, from plain HTML to Next.js, Python and Go, with your own values in them.

**No wizmoni yet?** Open the [live gallery](https://chesswizard.github.io/wizmoni-sdk/): every theme, layout and option, answering in your browser, with the code to copy. The same made-up wizmoni comes with the package, for designing and for your tests ([Try it without wizmoni](docs/en/01-start.md#try-it-without-wizmoni)).

→ [Getting started](docs/en/01-start.md) · [On your server](docs/en/02-server.md)

## Sections

| Section | In your software | Guide |
|---|---|---|
| 🤖 **Bots** | A chat on your site, answers in your code, WhatsApp, Slack and Google Meet, and every conversation as it happens | [Bots](docs/en/bots/01-overview.md) |

More of wizmoni follows, section by section, with new versions of the SDK. They share the package, the client, the keys and the errors, so what you set up today stays as it is.

Outside the console, a feature can do more than inside it:

- **Your design.** Every part that is seen can be shaped down to the last color, or drawn by yourself from its logic alone.
- **Your people.** Your server says who is signed in, and wizmoni knows them.
- **Your code in between.** Everything that happens arrives as an event, without an address of yours to open up. After a lost connection it goes on where it stopped.
- **Your tests.** The same made-up wizmoni runs in your test suite, without a key and without a network.

It waits when it should, tries again when that is safe, and never sends the same thing twice.

## Bots

You build a bot once in wizmoni: its name, its knowledge, what it may see. This section puts it to work where your people already are.

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/chat-en-dark.gif"><img alt="The chat on a shop page: a question is answered with a table, then the theme, the color and the layout change" src="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/chat-en.gif"></picture>

### A chat in one minute

Add **Web chat** to a bot in wizmoni. The **SDK** page of the console then shows it on a sample page, lets you set everything, and writes the files for your site with your own values, from plain HTML to Next.js. In its shortest form it is these lines before `</body>`:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.example.com"
  data-bot="YOUR_BOT_ID"
  data-publishable-key="wzpk_YOUR_KEY"
></script>
```

Or from npm:

```bash
npm install @wizmoni/sdk
```

```ts
import { createChat } from '@wizmoni/sdk/chat';

createChat({ apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY' });
```

```tsx
import { WizmoniChat } from '@wizmoni/sdk/react';

export const Help = () => <WizmoniChat apiUrl="https://wizmoni.example.com" bot="YOUR_BOT_ID" publishableKey="wzpk_YOUR_KEY" />;
```

No wizmoni yet? This one lives in the page and answers by itself, for trying, designing and testing:

```ts
import { createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';

createChat({ ...createDemo(), preset: 'candy' });
```

It streams answers with tables and code, takes photos and files, remembers the person, reconnects by itself, brings in your team when the bot does not know, and speaks six languages. On a phone it fills the screen; with a keyboard or a screen reader it works just as well.

→ [Bots](docs/en/bots/01-overview.md) · [The chat on your site](docs/en/bots/02-web-chat.md) · [React and other frameworks](docs/en/bots/04-react.md)

### Make it yours

**Twelve themes**, each with its own shapes and its own face, in light and dark:

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/themes-en-dark.jpg"><img alt="The twelve themes: Aurora, Classic, Minimal, Midnight, Paper, Glass, Candy, Forest, Sunset, Terminal, Brutal and Contrast" src="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/themes-en.jpg"></picture>

**Six layouts**: in a corner, in the middle, along the side, as a line to ask from, inside your page or as a page of its own. The closed chat stands in a corner or anywhere else, and people can drag it wherever they like, if you let them.

<picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/layouts-en-dark.jpg"><img alt="The six layouts: bubble, popup, sidebar, bar, inline and page" src="https://raw.githubusercontent.com/ChessWizard/wizmoni-sdk/main/docs/assets/layouts-en.jpg"></picture>

**Your own logo** takes the place of the face if you like: a picture, a GIF or a short film, with a size, a shape and a movement of its own.

**One color is enough**, and everything else follows. Or change every color, font, size and corner on its own: as an option, as an attribute, or in your own CSS, which always wins.

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  layout: 'sidebar',
  preset: 'minimal',
  accent: '#0f766e',
  theme: { font: 'Inter, sans-serif', radius: '8px' },
  css: '[part~="header"] { background: url("/pattern.svg"), var(--accent); }',
});
```

Bring your own button, header, greeting and messages, or take the logic alone and draw everything yourself with `ChatClient` or the `useChat()` hook.

→ [Design](docs/en/bots/03-design.md) · [The gallery with every option](https://chesswizard.github.io/wizmoni-sdk/)

### Bots from your server

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({ apiUrl: 'https://wizmoni.example.com', secretKey: process.env.WIZMONI_SECRET_KEY });
const bot = wizmoni.bot('YOUR_BOT_ID');
```

**Ask**, and get the whole answer or every word as it comes:

```ts
const answer = await bot.ask('How long does delivery take?');

for await (const words of bot.stream('Tell me about the lamps').text()) process.stdout.write(words);
```

**WhatsApp**: text, photos, documents, buttons, lists and templates. The bot goes on by itself when the person answers.

```ts
await bot.whatsapp.send('+31612345678', {
  type: 'buttons',
  text: 'Is tomorrow a good day for the delivery?',
  buttons: [{ id: 'yes', label: 'Yes' }, { id: 'later', label: 'Another day' }],
});
```

**Slack**: notices you can change later, and tickets your team takes and answers there.

```ts
const notice = await bot.slack.notify({ title: 'Nightly import', text: 'Started…', tone: 'info' });
await bot.slack.update(notice.id, { title: 'Nightly import', text: 'Done in **4 minutes**.', tone: 'success' });

await bot.tickets.create({ title: 'The invoice page is empty', priority: 'high', reference: 'case-7' });
```

**Google Meet**: send the bot to a call and get back what was decided.

```ts
const meeting = await bot.meet.join('https://meet.google.com/abc-defg-hij', { title: 'Weekly planning' });
```

When the call is over:

```ts
const { report, items } = await bot.meet.report(meeting.id);
```

**Everything as it happens**, with nothing to publish and nothing missed:

```ts
wizmoni.events.subscribe({
  on: {
    'conversation.updated': ({ conversation }) => console.log(conversation.status),
    'ticket.commented': ({ ticket, entry }) => console.log(ticket.number, entry.text),
    'message.updated': ({ message }) => console.log(message.delivery),
  },
});
```

→ [Bots from your server](docs/en/bots/05-server.md) · [WhatsApp, Slack and Google Meet](docs/en/bots/06-channels.md)

## In the package

One package, several doors. Import only the one you need; the rest never reaches your page.

| Import | What it is | Runs in |
|---|---|---|
| `@wizmoni/sdk` | The client for a server, for every section | Node.js and other servers |
| `@wizmoni/sdk/chat` | Bots: `createChat()`, and `ChatClient` for a chat you draw yourself | A page |
| `@wizmoni/sdk/react` | Bots: `<WizmoniChat>` and `useChat()` | React 18 or newer, Next.js |
| `@wizmoni/sdk/element` | Bots: the tag `<wizmoni-chat>`, for Vue, Svelte, Angular and plain HTML | A page |
| `@wizmoni/sdk/demo` | A made-up wizmoni for designing and testing | Both |
| `dist/cdn/chat.js` | Everything for a page in one file, from [jsDelivr](https://www.jsdelivr.com/package/npm/@wizmoni/sdk), unpkg or your own server | A `<script>` tag |

- **Small.** The whole chat stays under 62 kB compressed, the client alone under 12 kB. Every release is measured against these limits.
- **Everywhere.** Node.js 20 or newer on a server; Chrome and Edge from 111, Safari from 16.2 and Firefox from 113 in a page. It works with `import` and `require`, in every bundler.
- **Typed.** TypeScript types for every call, event and error are part of the package.

## Safe by default

- **Two keys.** A publishable key for the page opens only what visitors may use, only on your sites. A secret key for your server does only what you ticked. Mixing them up is refused at once.
- **Your server says who somebody is.** People you have signed in get a session of their own; nobody can pretend to be them.
- **Nothing on the side.** No telemetry, no cookies, no other servers. Host the script file yourself if you like.

→ [Security and privacy](docs/en/03-security.md)

## What you need

A [wizmoni](https://github.com/ChessWizard/wizmoni#try-it-in-one-minute) of your own, version 0.1.0-beta.20 or newer, with its API server switched on (`WIZMONI_API=on`). It is open source and runs on your server.

### Versions

| Install | What you get |
|---|---|
| `npm install @wizmoni/sdk` | The newest stable version; until there is one, the newest beta |
| `npm install @wizmoni/sdk@beta` | The newest beta, once there is a stable version |
| `npm install @wizmoni/sdk@0.1.0-beta.1` | Exactly this version, for pages and servers you keep |

The SDK is in beta: names may still change between versions, and the [changelog](CHANGELOG.md) says so when they do.

## Community

- wizmoni itself: [GitHub](https://github.com/ChessWizard/wizmoni), and the image on [Docker Hub](https://hub.docker.com/r/chesswizard07/wizmoni).
- Questions and ideas: [Discussions](https://github.com/ChessWizard/wizmoni/discussions) of wizmoni.
- Bugs and feature requests: [Issues](https://github.com/ChessWizard/wizmoni-sdk/issues/new/choose).
- Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md).
- Security issues: privately, as described in [SECURITY.md](SECURITY.md).

If the SDK is useful to you, a ⭐ helps other people find it.

## License

Apache License 2.0 — see [LICENSE](LICENSE).
