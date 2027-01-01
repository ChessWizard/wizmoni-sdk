# Examples

Small programs to start from. Copy a folder, put in your own address, bot and keys, and go on from there.

| Folder | What it shows |
|---|---|
| [`html`](html) | One page with a script tag: the chat in the colors of the page, opened by the page's own buttons |
| [`react`](react) | The finished chat as a component, and beside it a chat the page draws itself with `useChat()` |
| [`nextjs`](nextjs) | The chat in the layout of an App Router site, with a session for whoever is signed in |
| [`node`](node) | A server: a page with a signed-in chat, a program that follows the events, and one that writes to Slack and WhatsApp |
| [`acme`](acme) | A whole shop: the chat for visitors and signed-in customers, a help page, and a back office that answers them, writes to WhatsApp and Slack and follows what happens |
| [`gallery`](gallery) | Every theme and option to try, with the code to copy |

## Running them

**`html`** needs nothing but a web server. Fill in the three values, serve the folder and open http://localhost:8080. Your publishable key must allow the site `http://localhost:*`.

```bash
python3 -m http.server 8080 --directory examples/html
```

**`react`** answers by itself until you fill in `src/connection.ts`:

```bash
cd examples/react && npm install && npm run dev
```

**`nextjs`** takes its values from `.env`. Without the cookie `user` you are a visitor; with it, the server says that you are Lee.

```bash
cd examples/nextjs && cp .env.example .env && npm install && npm run dev
```

**`node`** needs Node.js 22.18 or newer, which runs TypeScript as it is:

```bash
cd examples/node && cp .env.example .env && npm install
```

| Command | What it does |
|---|---|
| `npm run server` | A page on http://localhost:3000 whose chat knows who is signed in, and an address that answers questions word by word |
| `npm run events` | Follows the bot, says when somebody waits for a person, and turns what was agreed in a meeting into tickets in Slack |
| `npm run send -- +31612345678` | Posts a notice to Slack, changes it, and sends a message with buttons to that WhatsApp number |

## Acme

A small lamp shop that uses all of the SDK. It needs Node.js 22.18 or newer and runs from this repository:

```bash
npm install && npm run acme
```

It opens on http://localhost:4330, `npm run acme -- tr` in Turkish. Until you connect it, a made-up wizmoni inside the shop answers.

| Page | What to look at |
|---|---|
| The shop | The chat with an animated logo that visitors can drag. **Sign in as Wizard** opens a session, and the bot knows the name and the order |
| Help | The same chat inside the page |
| Back office | Take over a conversation, answer it and give it back; write to WhatsApp and Slack, open a ticket, ask the bot, and see what happens as it happens |

`server.ts` is the whole server; the pages are in `site`, the look of the chat in `look.json` and every word in `words`.

**With a real bot.** Run this in the folder of a [wizmoni](https://github.com/ChessWizard/wizmoni) whose database and API server are on your computer:

```bash
npm run demo:acme -- ../wizmoni-sdk
```

It opens the project Acme and the bot Lumi, and writes address, bot and keys into `examples/acme/.env`. With another wizmoni, make a bot with a web chat and two keys yourself and fill in `.env.example`.

## The gallery

Twelve themes, six layouts, and every color, corner and movement in between. Choose, look at it on a desktop and on a phone, and copy the code: script tag, npm, React, HTML tag or CSS. It speaks English and Turkish and needs no wizmoni.

It is open to everyone on [chesswizard.github.io/wizmoni-sdk](https://chesswizard.github.io/wizmoni-sdk/). From this repository:

```bash
npm ci && npm run dev
```

It opens on http://127.0.0.1:4321; http://127.0.0.1:4321/wall.html shows all themes side by side. `npm run site` builds it into `dist-site`, ready for any web server.
