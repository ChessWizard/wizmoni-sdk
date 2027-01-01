<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/01-overview.md)
<!-- /nav -->

# Bots

You build a bot once in wizmoni: its name, its knowledge, what it may see. This section puts it to work where your people already are.

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/chat-en-dark.gif"><img alt="The chat on a shop page: a question is answered with a table, then the theme, the color and the layout change" src="../../assets/chat-en.gif"></picture>

## What you can do with it

| Where | What | Page |
|---|---|---|
| On your pages | A finished chat that looks like yours, with the people you have signed in | [The chat on your site](02-web-chat.md), [Design](03-design.md) |
| In your app | The same chat as a component, or only its logic for a design of your own | [React and other frameworks](04-react.md) |
| In your own software | Questions and answers, conversations to read and answer, and everything that happens | [Bots from your server](05-server.md) |
| In the channels people use | Messages and templates on WhatsApp, notices and tickets in Slack, notes from Google Meet | [WhatsApp, Slack and Google Meet](06-channels.md) |

You need a bot in your wizmoni; the [bot guide](https://github.com/ChessWizard/wizmoni/blob/main/docs/en/38-bots.md) shows how to make one.

## A chat on your site

The quickest way is the console: open **SDK → Bots**, choose **Chat on your site** and your bot, set the look on a sample page or describe it to Claude, and take finished files for your technology, from plain HTML to Next.js, with your address and your key in them. By hand it takes three steps:

**1. Add the channel.** Open the bot in the console, go to **Channels** and add **Web chat**. Choose who may write: everybody, or only people your site has signed in.

**2. Make a key.** The same page offers a **publishable key**. List the sites it works on, for example `https://shop.example.com`, and `http://localhost:*` to try it on your computer.

**3. Paste the code.** The console writes it with your own values. It goes before `</body>`:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.example.com"
  data-bot="YOUR_BOT_ID"
  data-publishable-key="wzpk_YOUR_KEY"
></script>
```

Or install the package and start the chat from your own code:

```bash
npm install @wizmoni/sdk
```

```ts
import { createChat } from '@wizmoni/sdk/chat';

createChat({
  apiUrl: 'https://wizmoni.example.com',
  bot: 'YOUR_BOT_ID',
  publishableKey: 'wzpk_YOUR_KEY',
});
```

Next: [the chat on your site](02-web-chat.md) for signed-in people and events, [design](03-design.md) to make it yours, [React and other frameworks](04-react.md).

## A question from your server

Make a **secret key** under **Settings → API** and keep it on the server:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.example.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});

const answer = await wizmoni.bot('YOUR_BOT_ID').ask('How long does delivery take?');
console.log(answer.text);
```

The console writes this for every call, for Node.js, curl, Python, PHP, Go, C#, Java and Ruby, and lets you try it on a made-up shop first.

Next: [bots from your server](05-server.md), and [WhatsApp, Slack and Google Meet](06-channels.md).

## Without a bot

`createDemo()` gives the chat a small server that lives in the page. You decide what it answers, so the same demo works for a design review and for the tests of your own page:

```ts
import { createDemo } from '@wizmoni/sdk/demo';

const demo = createDemo({
  name: 'Wizard',
  greeting: 'Hello! What are you looking for?',
  starters: ['Opening hours', 'Where are you?'],
  answer: ({ text }) => (text.includes('hours') ? 'We are open from **9 to 18**.' : 'Let me ask the team.'),
});
```

<!-- foot -->
← Previous: [Security and privacy](../03-security.md) · [Documentation](../README.md) · Next: [The chat on your site](02-web-chat.md) →
<!-- /foot -->
