<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/04-react.md)
<!-- /nav -->

# React and other frameworks

A component for React, a hook for a chat you draw yourself, and the same tag for Vue, Svelte, Angular and everything else that writes HTML.

## The component

```tsx
import { WizmoniChat } from '@wizmoni/sdk/react';

export function SupportChat() {
  return <WizmoniChat apiUrl="https://wizmoni.example.com" bot="YOUR_BOT_ID" publishableKey="wzpk_YOUR_KEY" sessionUrl="/api/wizmoni-session" />;
}
```

Its props are the [options](02-web-chat.md#options) and the [design](03-design.md) of the chat. Change them at any time; the conversation goes on. It works with React 18 and 19, and in the App Router of Next.js without `'use client'` of your own.

Put it into the layout that all pages share, so that the chat stays open from page to page.

| Prop | What it does |
|---|---|
| `open` | Opens and closes it from your state |
| `onReady`, `onOpen`, `onClose`, `onMessage`, `onConversation`, `onMove`, `onProblem` | [What happens in the chat](02-web-chat.md#what-happens-in-the-chat) |
| `renderMessage` | Draws a message with your own component; null keeps the usual look |
| `children` | Your own parts, with the attribute [`slot`](03-design.md#your-own-parts) |
| `ref` | The element, for `open()`, `ask()` and the rest |

```tsx
import type { WizmoniChatElement } from '@wizmoni/sdk/chat';
import { WizmoniChat } from '@wizmoni/sdk/react';
import { useRef } from 'react';

export function Help() {
  const chat = useRef<WizmoniChatElement>(null);
  return (
    <>
      <button onClick={() => chat.current?.ask('How do I return something?')}>Returns</button>
      <WizmoniChat
        ref={chat}
        apiUrl="https://wizmoni.example.com"
        bot="YOUR_BOT_ID"
        publishableKey="wzpk_YOUR_KEY"
        preset="paper"
        renderMessage={(message) => (message.role === 'agent' ? <TeamCard author={message.author} text={message.text} /> : null)}
      >
        <small slot="footer">Answers may be wrong.</small>
      </WizmoniChat>
    </>
  );
}
```

## A chat you draw yourself

`useChat()` gives you the state and the client, and no design at all. It adds about 10 kB to your page.

```tsx
import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent } from 'react';
import { useState } from 'react';

export function OwnChat() {
  const { items, activity, phase, client } = useChat({ apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY' });
  const [text, setText] = useState('');

  const send = (event: FormEvent) => {
    event.preventDefault();
    void client.send(text);
    setText('');
  };

  if (phase === 'signed-out') return <a href="/login">Sign in to chat</a>;
  return (
    <section>
      {items.map((item) => (
        <article key={item.key} data-role={item.role}>
          {item.role === 'user' ? item.text : <MessageText text={item.text} writing={item.state === 'writing'} />}
          {item.state === 'failed' && <button onClick={() => void client.retry(item.key)}>Send again</button>}
        </article>
      ))}
      {activity === 'thinking' && <p>Thinking…</p>}
      <form onSubmit={send}>
        <input value={text} onChange={(event) => setText(event.target.value)} />
      </form>
    </section>
  );
}
```

- `MessageText` turns the Markdown of the bot and your team into elements, also while an answer is growing. HTML in it stays text, and your own CSS gives it its look.
- `useChat(options, { visible: false })` counts answers as unread while your chat is hidden, and loads nothing before it is needed.
- Give the client to several components, or to the finished window: `<WizmoniChat client={client} />`.

What the state holds is listed in [The chat on your site](02-web-chat.md#a-chat-you-draw-yourself).

## The session in Next.js

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();

export const POST = wizmoni.bot('YOUR_BOT_ID').sessions.handler(async (request) => {
  const user = await currentUser(request);
  return user && { user: { id: user.id, name: user.name, email: user.email } };
});
```

Save it as `app/api/wizmoni-session/route.ts` and set `WIZMONI_API_URL`, `WIZMONI_SECRET_KEY` and `WIZMONI_PUBLISHABLE_KEY`.

## Vue

Vue passes `options` as a property, so one object is enough:

```vue
<script setup>
import '@wizmoni/sdk/element';

const options = { apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY', preset: 'candy' };
</script>

<template>
  <wizmoni-chat :options="options" />
</template>
```

Tell the compiler about the tag, in `vite.config.js`: `vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'wizmoni-chat' } } })`.

## Svelte

```svelte
<script>
  import '@wizmoni/sdk/element';

  const options = { apiUrl: 'https://wizmoni.example.com', bot: 'YOUR_BOT_ID', publishableKey: 'wzpk_YOUR_KEY' };
</script>

<wizmoni-chat {options}></wizmoni-chat>
```

## Angular

Add `CUSTOM_ELEMENTS_SCHEMA` to the component, import `@wizmoni/sdk/element` once, and bind the property:

```html
<wizmoni-chat [options]="options"></wizmoni-chat>
```

## Everything else

`createChat()` works wherever JavaScript runs in a page, and the [script tag](02-web-chat.md#three-ways-to-add-it) where it does not, for example in a site builder or a shop system.

<!-- foot -->
← Previous: [Design](03-design.md) · [Documentation](../README.md) · Next: [Bots from your server](05-server.md) →
<!-- /foot -->
