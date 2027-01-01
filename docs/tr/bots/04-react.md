<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/04-react.md)
<!-- /nav -->

# React ve diğerleri

React için bir bileşen, kendi çizdiğiniz sohbet için bir hook; Vue, Svelte, Angular ve HTML yazan her şey için de aynı etiket.

## Bileşen

```tsx
import { WizmoniChat } from '@wizmoni/sdk/react';

export function SupportChat() {
  return <WizmoniChat apiUrl="https://wizmoni.ornek.com" bot="BOT_ID" publishableKey="wzpk_ANAHTAR" sessionUrl="/api/wizmoni-session" />;
}
```

Prop'ları sohbetin [seçenekleri](02-web-chat.md#seçenekler) ve [tasarımıdır](03-design.md). İstediğiniz an değiştirin; konuşma sürer. React 18 ve 19 ile, Next.js App Router'da da kendi `'use client'` satırınız olmadan çalışır.

Onu tüm sayfaların paylaştığı layout'a koyun; sohbet sayfadan sayfaya açık kalır.

| Prop | Ne yapar |
|---|---|
| `open` | Kendi durumunuzdan açıp kapatır |
| `onReady`, `onOpen`, `onClose`, `onMessage`, `onConversation`, `onMove`, `onProblem` | [Sohbette olanlar](02-web-chat.md#sohbette-olanlar) |
| `renderMessage` | Bir mesajı kendi bileşeninizle çizer; null her zamanki görünümü bırakır |
| `children` | Kendi parçalarınız, [`slot`](03-design.md#kendi-parçalarınız) özniteliğiyle |
| `ref` | Öğenin kendisi; `open()`, `ask()` ve diğerleri için |

```tsx
import type { WizmoniChatElement } from '@wizmoni/sdk/chat';
import { WizmoniChat } from '@wizmoni/sdk/react';
import { useRef } from 'react';

export function Help() {
  const chat = useRef<WizmoniChatElement>(null);
  return (
    <>
      <button onClick={() => chat.current?.ask('Bir ürünü nasıl iade ederim?')}>İadeler</button>
      <WizmoniChat
        ref={chat}
        apiUrl="https://wizmoni.ornek.com"
        bot="BOT_ID"
        publishableKey="wzpk_ANAHTAR"
        preset="paper"
        renderMessage={(message) => (message.role === 'agent' ? <TeamCard author={message.author} text={message.text} /> : null)}
      >
        <small slot="footer">Cevaplar yanlış olabilir.</small>
      </WizmoniChat>
    </>
  );
}
```

## Kendi çizdiğiniz sohbet

`useChat()` size durumu ve istemciyi verir, hiçbir tasarım vermez. Sayfanıza yaklaşık 10 kB ekler.

```tsx
import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent } from 'react';
import { useState } from 'react';

export function OwnChat() {
  const { items, activity, phase, client } = useChat({ apiUrl: 'https://wizmoni.ornek.com', bot: 'BOT_ID', publishableKey: 'wzpk_ANAHTAR' });
  const [text, setText] = useState('');

  const send = (event: FormEvent) => {
    event.preventDefault();
    void client.send(text);
    setText('');
  };

  if (phase === 'signed-out') return <a href="/giris">Sohbet için giriş yapın</a>;
  return (
    <section>
      {items.map((item) => (
        <article key={item.key} data-role={item.role}>
          {item.role === 'user' ? item.text : <MessageText text={item.text} writing={item.state === 'writing'} />}
          {item.state === 'failed' && <button onClick={() => void client.retry(item.key)}>Yeniden gönder</button>}
        </article>
      ))}
      {activity === 'thinking' && <p>Düşünüyor…</p>}
      <form onSubmit={send}>
        <input value={text} onChange={(event) => setText(event.target.value)} />
      </form>
    </section>
  );
}
```

- `MessageText`, botun ve ekibinizin yazdığı Markdown'ı cevap daha yazılırken bile öğelere çevirir. İçindeki HTML yazı olarak kalır, görünümünü kendi CSS'iniz verir.
- `useChat(options, { visible: false })` sohbetiniz gizliyken gelen cevapları okunmamış sayar ve gerekmeden hiçbir şey yüklemez.
- İstemciyi birkaç bileşene ya da hazır pencereye verebilirsiniz: `<WizmoniChat client={client} />`.

Durumun içinde neler olduğu [Sitede sohbet](02-web-chat.md#kendi-çizdiğiniz-sohbet) sayfasında listelenir.

## Next.js'te oturum

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();

export const POST = wizmoni.bot('BOT_ID').sessions.handler(async (request) => {
  const user = await currentUser(request);
  return user && { user: { id: user.id, name: user.name, email: user.email } };
});
```

Bunu `app/api/wizmoni-session/route.ts` olarak kaydedin; `WIZMONI_API_URL`, `WIZMONI_SECRET_KEY` ve `WIZMONI_PUBLISHABLE_KEY` değerlerini verin.

## Vue

Vue `options` değerini özellik olarak geçirir, yani tek bir nesne yeter:

```vue
<script setup>
import '@wizmoni/sdk/element';

const options = { apiUrl: 'https://wizmoni.ornek.com', bot: 'BOT_ID', publishableKey: 'wzpk_ANAHTAR', preset: 'candy' };
</script>

<template>
  <wizmoni-chat :options="options" />
</template>
```

Derleyiciye etiketi `vite.config.js` içinde tanıtın: `vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'wizmoni-chat' } } })`.

## Svelte

```svelte
<script>
  import '@wizmoni/sdk/element';

  const options = { apiUrl: 'https://wizmoni.ornek.com', bot: 'BOT_ID', publishableKey: 'wzpk_ANAHTAR' };
</script>

<wizmoni-chat {options}></wizmoni-chat>
```

## Angular

Bileşene `CUSTOM_ELEMENTS_SCHEMA` ekleyin, `@wizmoni/sdk/element` paketini bir kez içe aktarın ve özelliği bağlayın:

```html
<wizmoni-chat [options]="options"></wizmoni-chat>
```

## Diğer her şey

`createChat()` bir sayfada JavaScript'in çalıştığı her yerde, [script etiketi](02-web-chat.md#eklemenin-üç-yolu) de çalışmadığı yerlerde işe yarar; örneğin bir site aracında ya da mağaza sisteminde.

<!-- foot -->
← Önceki: [Tasarım](03-design.md) · [Dokümantasyon](../README.md) · Sonraki: [Sunucunuzdan botlar](05-server.md) →
<!-- /foot -->
