<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/06-channels.md)
<!-- /nav -->

# WhatsApp, Slack ve Google Meet

Aynı bot farklı yerlerde farklı işler yapabilir: WhatsApp'ta insanlarla konuşur, Slack'te ekibinize haber verip talep açar, bir toplantıyı dinler. Bu sayfa her birini sunucunuzdan gösterir.

Kanallar konsolda, botun **Kanallar** sekmesinde kurulur. Tüm örnekler bir botla başlar:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();
const bot = wizmoni.bot('BOT_ID');
```

`await bot.can('slack', 'ticket')` bir kanalın olup olmadığını ve neler yapabildiğini söyler; yetenekler aşağıda her kanalın altındadır.

## WhatsApp

Önce siz yazın, sonra konuşmayı bota bırakın. Kişi cevap verince bot, aynı konuşmada kendiliğinden devam eder.

```ts
await bot.whatsapp.send('+31612345678', 'Siparişiniz yola çıktı.');
```

Numara ülke koduyla yazılır. Gönderdiğiniz, kelimelerden fazlası olabilir:

```ts
await bot.whatsapp.send(to, { type: 'media', media: 'document', url: 'https://magaza.ornek.com/fatura.pdf', filename: 'Fatura 1042.pdf' });

await bot.whatsapp.send(to, {
  type: 'buttons',
  text: 'Teslimat için yarın uygun mu?',
  buttons: [
    { id: 'yes', label: 'Evet' },
    { id: 'later', label: 'Başka bir gün' },
  ],
});

await bot.whatsapp.send(to, {
  type: 'list',
  text: 'Ne zaman gelelim?',
  button: 'Saat seçin',
  sections: [{ rows: [{ id: 'am', label: 'Sabah', description: '8 ile 12 arası' }, { id: 'pm', label: 'Öğleden sonra', description: '12 ile 18 arası' }] }],
});

await bot.whatsapp.send(to, { type: 'link', text: 'Paketinizi izleyin', label: 'Aç', url: 'https://magaza.ornek.com/takip/1042' });
await bot.whatsapp.send(to, { type: 'location', text: 'Nereye getirelim?' });
```

### 24 saatten sonra

WhatsApp, kişi en son yazdıktan sonra 24 saat boyunca serbestçe yazmanıza izin verir. Daha sonra yalnızca onaylattığınız bir şablon gider; SDK bunu `whatsapp_window_closed` ile söyler.

```ts
import { isApiError } from '@wizmoni/sdk';

const ready = { type: 'template', name: 'order_ready', language: 'tr', values: ['1042'] } as const;

try {
  await bot.whatsapp.send(to, '1042 numaralı siparişiniz hazır.');
} catch (error) {
  if (!isApiError(error, 'whatsapp_window_closed')) throw error;
  await bot.whatsapp.send(to, ready);
}
```

`values`, `{{1}}` ve `{{2}}` için bir liste ya da adlandırılmış yerler için bir nesnedir. Ekibiniz eski bir WhatsApp konuşmasına `conversations.reply` ile cevap verdiğinde de aynı kod döner.

Şablon ayrıca üstünde bir fotoğraf, video, belge, konum ya da ürün, düğmelerinin değişen parçasını, kaydırmalı kartları ve tek kullanımlık bir `code` taşıyabilir. Yalnızca değişeni verin; gerisi onaylı şablonda durur.

```ts
await bot.whatsapp.send(to, {
  type: 'template',
  name: 'order_shipped',
  language: 'tr',
  values: { first_name: 'Mina', order: '1042' },
  header: { type: 'image', url: 'https://magaza.ornek.com/paket.jpg' },
  buttons: [{ index: 1, type: 'link', value: 'takip/1042' }],
});
```

`index`, düğmenin şablondaki yeridir ve 0'dan başlar. WhatsApp bir şablonu reddederse hatanın mesajı nedeni söyler: eksik bir değer ya da duraklatılmış bir şablon gibi. wizmoni [onaylı şablonlarınızı](https://github.com/ChessWizard/wizmoni/blob/main/docs/tr/38-bots.md#whatsapp-şablonları) okuyabiliyorsa küçük farkları kendisi giderir: şablonda adlandırılmış yerler varken verilen bir listeyi ya da `en_US` olarak onaylanmış bir şablon için `en` yazılmasını.

### Ulaştı mı?

```ts
const { message, conversationId } = await bot.whatsapp.send(to, 'Yarın görüşürüz!');

for await (const event of bot.conversations.follow(conversationId, { after: message.id })) {
  if (event.type === 'message' && event.message.id === message.id) console.log(event.message.delivery);
}
```

`delivery`, `sent` durumundan `delivered` ve `read` durumuna ya da `failed` durumuna geçer. Tüm mesajlar için birden [`message.updated`](05-server.md#botlarınızın-olayları) olayını dinleyin.

### Konuşma

```ts
const conversation = await bot.whatsapp.conversationWith('+31612345678');

if (conversation) {
  await bot.conversations.handOver(conversation.id);
  await bot.conversations.reply(conversation.id, { text: 'Merhaba, ben mağazadan Mina.', author: 'Mina' });
}
```

Kanalın yetenekleri: `chat`, `text`, `media`, `buttons`, `list`, `link`, `location`, `template`.

## Slack

### Bildirimler

Yalnızca kelimeler yeter. Başlık, alanlar ve bağlantılarla bildirim bir karta dönüşür:

```ts
const notice = await bot.slack.notify({
  title: 'Gece aktarımı',
  text: '48.210 ürün okunuyor…',
  tone: 'info',
  fields: [{ label: 'Başlatan', value: 'zamanlayıcı' }],
  links: [{ label: 'Logu aç', url: 'https://isler.ornek.com/runs/88' }],
});

await bot.slack.update(notice.id, { title: 'Gece aktarımı', text: '**4 dakikada** bitti.', tone: 'success' });
await bot.slack.notify({ replyTo: notice.id, text: '12 ürünün fiyatı yoktu.' });
```

- `tone` kartı renklendirir: `neutral`, `info`, `success`, `warning` ya da `danger`.
- `update` ikinci bir bildirim yazmak yerine ilkini olduğu yerde değiştirir; `replyTo` onun altındaki yazışmaya ekler.
- `room` bir Slack kanalının kimliğidir. Yazılmazsa bildirim, konsolda bot için seçtiğiniz kanala gider. Bot yalnızca orada izin verilen kanallara yazar.

### Talepler

Talep, ekibinizin Slack'te düğmelerle aldığı, cevapladığı ve çözdüğü, kodunuzun da izlediği bir karttır.

```ts
const ticket = await bot.tickets.create({
  title: 'Fatura sayfası boş',
  body: 'Bu sabahtan beri `/faturalar` **üç müşteride** hiçbir şey göstermiyor.',
  priority: 'high',
  requester: { id: user.id, name: user.name, email: user.email },
  fields: [{ label: 'Paket', value: 'Team' }],
  labels: ['billing'],
  reference: `case-${supportCase.id}`,
});

console.log(`#${ticket.number}`, ticket.status);
```

`reference` sizin kendi kimliğinizdir. Aynısıyla ikinci bir talep reddedilir, yani hiçbir şey iki kez açılmaz; `bot.tickets.find('case-7')` de onu yeniden bulur.

```ts
await bot.tickets.comment(ticket.id, 'İki müşteri daha aynı şeyi yazdı.');
await bot.tickets.update(ticket.id, { priority: 'urgent', assignee: 'Mina' });
await bot.tickets.resolve(ticket.id);

for await (const { source, author, text } of bot.tickets.entries(ticket.id)) console.log(source, author, text);
```

Ekibinizin kartın altına yazdıkları size geri gelir:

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

`conversationId` verirseniz talep bir konuşmaya bağlanır: ekibin Slack'te yazdıkları doğrudan kişiye gider, sitede ya da WhatsApp'ta.

Bot sitenizdeki bir konuşmayı ekibinize devrettiğinde talebi kendisi de açabilir: web sohbeti ayarlarında **Bota Slack'te talep açtırabilir** seçeneğini açın. Kodunuz bunu yalnızca `ticket.created` olarak duyar.

Kanalın yetenekleri: `chat`, `notice`, `ticket`.

## Google Meet

Botu bir görüşmeye gönderin, sonucu kendi sisteminize alın:

```ts
const meeting = await bot.meet.join('https://meet.google.com/abc-defg-hij', {
  title: 'Haftalık planlama',
  joinAt: new Date('2027-01-11T09:00:00Z'),
  mode: 'notes',
});
```

| `mode` | Botun yaptığı |
|---|---|
| `notes` | Dinler ve notları yazar |
| `chat` | Ayrıca görüşmenin sohbetinde soruları cevaplar |
| `voice` | Ayrıca konuşur |

`joinAt` olmazsa hemen katılır. `bot.meet.leave(meeting.id)` onu görüşmeden çıkarır ya da planlanmış olanı iptal eder.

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

`get()` dökümü de taşır, `bot.meet.check(meeting.id, item.id)` bir aksiyon maddesini işaretler. Olaylar olmadan, `await bot.meet.report(meeting.id)` notları ister ve yazılana kadar bekler.

Kanalın yetenekleri: `join`, `schedule`, `transcript`, `report`, bot sesini kullanabiliyorsa bir de `speak`.

## Hepsi birlikte

Kanallar kodunuzda buluşur. Burada bir sipariş takılıyor: ekibiniz Slack'te bir talep görür, onu çözdüğünde müşteri haberi WhatsApp'tan alır:

```ts
await bot.tickets.create({
  title: `${order.id} numaralı sipariş teslim edilemiyor`,
  priority: 'high',
  requester: { id: user.id, name: user.name },
  reference: `order-${order.id}`,
});

wizmoni.events.subscribe({
  on: {
    'ticket.updated': async ({ ticket }) => {
      if (ticket.status !== 'resolved' || !ticket.reference?.startsWith('order-')) return;
      const { id, phone } = await db.order(ticket.reference.slice(6));
      await bot.whatsapp.send(phone, { type: 'template', name: 'order_solved', language: 'tr', values: [id] }, { idempotencyKey: `solved:${ticket.id}` });
    },
  },
});
```

<!-- foot -->
← Önceki: [Sunucunuzdan botlar](05-server.md) · [Dokümantasyon](../README.md) · Sonraki: [SDK'yi geliştirmek](../04-development.md) →
<!-- /foot -->
