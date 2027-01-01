<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/02-web-chat.md)
<!-- /nav -->

# The chat on your site

A finished chat window for any page: it streams answers, takes photos and files, remembers the person and brings in your team. This page is about using it; how it looks is in [Design](03-design.md).

## Three ways to add it

**A script tag**, for any page and any site builder. The options are attributes that start with `data-`:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.example.com"
  data-bot="YOUR_BOT_ID"
  data-publishable-key="wzpk_YOUR_KEY"
  data-layout="sidebar"
></script>
```

**A function**, when you use a bundler. It returns the element, which you can steer:

```ts
import { createChat } from '@wizmoni/sdk/chat';

const chat = createChat({
  apiUrl: 'https://wizmoni.example.com',
  bot: 'YOUR_BOT_ID',
  publishableKey: 'wzpk_YOUR_KEY',
  layout: 'sidebar',
});
```

**A tag of its own**, to place it in your HTML. The same script makes the tag known, this time without attributes:

```html
<script async src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"></script>

<wizmoni-chat api-url="https://wizmoni.example.com" bot="YOUR_BOT_ID" publishable-key="wzpk_YOUR_KEY" layout="inline"></wizmoni-chat>
```

With a bundler, `import '@wizmoni/sdk/element'` takes the place of that script.

React has a [component](04-react.md). The three ways know the same options: `layout` in code is `data-layout` on the script and `layout` on the tag.

For a site in production, write a version instead of `latest`, such as `@wizmoni/sdk@0.1.0-beta.1`, so that the file changes only when you want it to.

## Options

What you leave out comes from the console, so the look can be changed there without touching your site. What you set here wins.

| Option | What it does |
|---|---|
| `apiUrl`, `bot`, `publishableKey` | Where wizmoni is, which bot, and the key for this site. The console shows all three |
| `sessionUrl` or `getSession` | Who is signed in; see [below](#people-you-have-signed-in) |
| `name` | What to call a visitor, when your page knows it |
| `locale` | The language of the window. Left out: the language of your page |
| `page` | `false` keeps from the bot which page the person is on. It never sees what follows the `?` |
| `remember` | `false` forgets a visitor when the tab is closed |
| `resumeHours` | Goes on with the last conversation when it is younger than this. 24 when left out |
| `open` | Open from the start, except on phones |
| `openAfterMs` | Opens by itself after this many milliseconds: once in a tab, never on phones, and not when the person had it open already |
| `pages` | Where it is shown, such as `/help/*` for /help and everything below it. With `!` in front, every page but this one. In an attribute, put `\|` between them |
| `devices` | `desktop` leaves phones out, `phone` shows it only there. Left out: everywhere |
| `target` | `createChat` only: the element to put it in, or a selector |
| `starters` | Questions to start with. In an attribute, put `\|` between them |
| `teaser`, `teaserAfterMs` | An invitation beside the closed chat, and when it appears. One comes in a tab, also when your page gives it later |
| `selection` | Offers to ask about text the person selects on your page |
| `shortcut` | Opens with Ctrl K or ⌘ K |
| `sound` | A soft tone when an answer arrives while nobody is looking |
| `signInUrl`, `privacyUrl` | Links shown when somebody has to sign in, and under the place to write |
| `texts` | Your own words, see [Languages and words](#languages-and-words) |

How long a message may be, and how many files of which size go with it, is set in the console with the web chat and the bot. The window keeps to it and tells the person in their language.

The look has options of its own, from the theme to your logo and the place on the page, all in [Design](03-design.md).

## Opening it from your page

Any element can open the chat, without code:

```html
<button data-wizmoni-open>Chat with us</button>
<button data-wizmoni-ask="How do I return something?">Returns</button>
```

From code, the element has methods:

```ts
chat.open();
chat.close();
chat.toggle();
chat.ask('Which lamp fits a small desk?');
chat.moveTo('90% 50%');
chat.configure({ accent: '#0f766e' });
chat.destroy();
```

With `launcher: 'none'` nothing is shown until you open it, so the chat can hide behind a button of your own. With the script tag, the element is `Wizmoni.chat`.

A script with `async` runs once it has arrived. Wait for it before you call a method from another script: `await customElements.whenDefined('wizmoni-chat')`.

Two chats on one page? `data-wizmoni-bot="BOT_ID"` on the button says which one it opens.

## People you have signed in

A visitor is anonymous. When your site knows who is there, let your server say so: the bot then knows the name and the facts you add, and the person finds their conversations again on every device.

**On your server**, answer with a session for whoever is signed in. In Next.js, Hono, Remix and others that speak `Request` and `Response`:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();

export const POST = wizmoni.bot('YOUR_BOT_ID').sessions.handler(async (request) => {
  const user = await currentUser(request);
  if (!user) return null;
  return { user: { id: user.id, name: user.name, email: user.email }, attributes: { plan: user.plan } };
});
```

In Express and others:

```ts
app.post('/api/wizmoni-session', async (request, response) => {
  const session = await bot.sessions.create({
    publishableKey: 'wzpk_YOUR_KEY',
    user: { id: request.user.id, name: request.user.name, email: request.user.email },
  });
  response.json(session);
});
```

**In the page**, name that address:

```ts
createChat({ apiUrl, bot, publishableKey, sessionUrl: '/api/wizmoni-session' });
```

The chat asks for a session when it needs one and again before it ends. `401` means that nobody is signed in: visitors may then write as before, or see `signInUrl` when the bot only talks with people you know.

- Take the person from your own sign-in, never from what the page sends. Otherwise anybody could read somebody else's conversations.
- When somebody signs in or out while the page stays open, tell the chat: `chat.client?.identityChanged()` after a sign-in, `chat.client?.signOut()` after a sign-out. On your server, `bot.sessions.revokeUser(user.id)` closes all chats of a person.

## What happens in the chat

```ts
chat.on('message', (message) => console.log(message.author, message.text));
chat.on('conversation', ({ status }) => status === 'handoff' && track('needs a person'));
chat.on('problem', ({ code }) => console.warn(code));
```

| Event | When |
|---|---|
| `ready` | The chat is on the page; it carries the settings of the bot |
| `open`, `close` | The window opened or closed |
| `message` | The bot or your team wrote |
| `conversation` | A conversation began, went to your team, came back or ended |
| `move` | Somebody dragged the button or the window. It carries the `part` and its new `position`, null when it went back |
| `problem` | Something did not work |

They are DOM events too, named `wizmoni:message` and so on, and rise through the page: `document.addEventListener('wizmoni:open', …)`.

## Languages and words

The window speaks English, Turkish, German, French, Spanish and Arabic, and follows the language of your page. Change any text, or add a language:

```ts
createChat({ apiUrl, bot, publishableKey, texts: { write: 'Ask me anything about lamps', launcher: 'Need a hand?' } });
```

The names of the texts are in the type `ChatTexts`. What the bot itself says follows its own language settings in the console.

## A chat you draw yourself

`ChatClient` is the same chat without a face: it sends, streams, reconnects and remembers, and you draw its state.

```ts
import { ChatClient } from '@wizmoni/sdk/chat';

const client = new ChatClient({ apiUrl, bot, publishableKey });

client.subscribe(() => draw(client.getState()));
client.connect();
client.setVisible(true);
await client.load();
await client.send('Hello!');
```

The state holds everything there is to show:

| In the state | What it is |
|---|---|
| `phase` | `idle`, `loading`, `ready`, `signed-out` or `failed` |
| `items` | The messages. A growing answer is one of them, with the state `writing` |
| `activity` | What the bot does before the first word: `thinking` or `reading` |
| `conversation` | Its `status` says whether the bot or your team answers |
| `unread`, `history`, `problem`, `config` | Answers nobody has seen, earlier conversations, the last problem, the settings of the bot |

`client` also has `retry`, `rate`, `askForPerson`, `finish`, `startNew`, `openConversation`, `loadEarlier` and `loadHistory`. In React, [`useChat()`](04-react.md#a-chat-you-draw-yourself) does the first five lines for you. You can also keep the window and draw only [the messages](03-design.md#your-own-parts).

The bot and your team write Markdown. `MarkdownView` turns it into paragraphs, lists, tables and links, also while an answer is still growing; HTML in it stays text:

```ts
import { MarkdownView } from '@wizmoni/sdk/chat';

const view = new MarkdownView();
document.querySelector('#answer')?.append(view.element);

client.subscribe(() => {
  const last = client.getState().items.at(-1);
  if (last?.role === 'assistant') view.write(last.text, last.state === 'writing');
});
```

## When the chat does not appear

Open the console of the browser. The SDK writes there what wizmoni answered:

| Code | What to do |
|---|---|
| `origin_not_allowed` | Add the address of the page to **Sites** of the key, with its scheme and port |
| `key_invalid`, `key_revoked`, `key_expired` | Copy the publishable key again, or make a new one |
| `channel_not_ready` | Add **Web chat** to the bot and switch it on |
| `sign_in_required` | Only signed-in people may write to this bot: give `sessionUrl` |
| `unexpected_response` | `apiUrl` leads somewhere else. Open it in the browser with `/health` behind it; wizmoni answers with its version |
| Nothing at all | A Content-Security-Policy may stop the file; see [Security](../03-security.md#content-security-policy) |

<!-- foot -->
← Previous: [Bots](01-overview.md) · [Documentation](../README.md) · Next: [Design](03-design.md) →
<!-- /foot -->
