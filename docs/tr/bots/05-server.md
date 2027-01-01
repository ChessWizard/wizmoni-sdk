<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/05-server.md)
<!-- /nav -->

# Sunucunuzdan botlar

Bir bota soru sorun, konuşmalarını okuyup cevaplayın, olanları izleyin. Hepsi [istemciden](../02-server.md) ve bir bottan başlar:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();
const bot = wizmoni.bot('BOT_ID');

if (await bot.can('whatsapp', 'template')) {
  console.log('Bu bot WhatsApp şablonu gönderebilir.');
}
```

## Soru sormak

```ts
const answer = await bot.ask('Mavi lamba stokta var mı?', {
  user: { id: 'u_1042', name: 'Lee' },
  attributes: { plan: 'team', country: 'NL' },
  length: 'short',
});

console.log(answer.text, answer.sources, answer.handedOff);
```

Bot, diğer kanallarda olduğu gibi kendi kimliği, bilgisi ve sınırlarıyla cevap verir. `attributes` kullanabileceği bilgilerdir; `user` soruyu o kişinin günlük sınırına sayar. `text` Markdown biçimindedir.

Bir soru, botun modelinin okuyabildiği kadar uzun olabilir: en fazla 2.500.000 karakter. Model için fazla uzun olan bir soru `too_large` koduyla reddedilir; `detail` ne kadar fazla olduğunu söyler.

### Kelime kelime

`stream()` cevabı yazılırken verir:

```ts
for await (const words of bot.stream('Lambaları anlat').text()) {
  process.stdout.write(words);
}
```

Her adımı görmek için akışın kendisi üzerinde dönün ya da onu tarayıcıya aktarın:

```ts
app.get('/ask', async (request) => {
  const stream = bot.stream(new URL(request.url).searchParams.get('q') ?? '');
  return new Response(stream.toReadableStream(), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
});
```

`await stream.answer()` bitmiş cevabı kaynaklarıyla döndürür.

### Art arda sorular

Tek bir soru, öncekini bilmez. `talk()` hatırlar:

```ts
const talk = bot.talk({ user: { id: 'u_1042' } });

await talk.ask('100 doların altında hangi lambalar var?');
const second = await talk.ask('Peki hangilerinin ışığı kısılabiliyor?');
```

Bu hafıza sizin programınızdadır ve son 200 soruyu cevaplarıyla tutar. Model hepsini tek seferde okuyamazsa wizmoni en eskileri dışarıda bırakır. wizmoni'nin sakladığı konuşmalar için [web sohbetini](02-web-chat.md) ya da bir kanalı kullanın.

## Konuşmalar

İnsanların bota her kanalda yazdıkları:

```ts
for await (const conversation of bot.conversations.list({ status: 'handoff' })) {
  console.log(conversation.channel, conversation.contact.name, conversation.title);
}
```

```ts
const messages = await bot.conversations.messages(conversation.id).all();

await bot.conversations.handOver(conversation.id);
await bot.conversations.reply(conversation.id, { text: 'Lambanız yola çıktı.', author: 'Mina' });
await bot.conversations.reopen(conversation.id);
await bot.conversations.close(conversation.id);
await bot.conversations.delete(conversation.id);
```

- `handOver` botu durdurur ve kişiyi ekibinize bırakır; `reopen` yeniden botun cevap vermesini sağlar.
- `reply` ekibinizden biri olarak, konuşmanın geçtiği kanalda yazar.
- `delete` konuşmayı ve mesajlarını kalıcı olarak siler.

`follow()` tek bir konuşmada olanları anında söyler:

```ts
for await (const event of bot.conversations.follow(conversation.id)) {
  if (event.type === 'message') console.log(event.message.role, event.message.text);
}
```

### Kendi kopyanız

`export()` konuşmaları tüm mesajlarıyla, bütün olarak okur; yalnızca kendi veritabanınızda duranlar da gelir:

```ts
for await (const { conversation, messages } of bot.conversations.export({ from: new Date('2026-01-01') })) {
  await save(conversation, messages);
}
```

Hepsi tek istekle, döngünüzün aldığı hızda gelir. Yarıda kalırsa hata fırlatır, böylece bir parçayı bütünü sanmazsınız; o zaman yeniden başlatın. `channel`, `status`, `contact`, `search`, `from` ve `to`, `list()` içinde olduğu gibi burada da daraltır.

Kopyayı güncel tutmak için [olayları](#botlarınızın-olayları) izleyin: `message.created` yeni gelenleri getirir, `conversation.deleted` sizin tarafta neyi sileceğinizi söyler.

```ts
wizmoni.events.subscribe({
  on: {
    'message.created': ({ conversation, message }) => save(conversation, [message]),
    'conversation.deleted': ({ conversationId }) => forget(conversationId),
  },
});
```

### Ne kadar saklandıkları

Bu, botun **Saklama** sekmesinde ayarlanır ([Saklama](https://github.com/ChessWizard/wizmoni/blob/main/docs/tr/38-bots.md#saklama)). Sunucunuz `storage:read` ve `storage:write` izinleriyle okuyabilir ve değiştirebilir:

```ts
const storage = await bot.storage.get();
console.log(storage.keep, storage.days, storage.held.messages, storage.database?.name);

await bot.storage.update({ days: 365, mask: true });
```

| Ayar | Ne yapar |
|---|---|
| `keep` | `'all'` konuşmaları saklar, `'needed'` kişi `quietHours` kadar sessiz kalınca mesajlarını siler |
| `days` | Bu kadar günden eski mesajları siler; `0` hep saklar |
| `mask` | Kart ve hesap numaralarını, kimlik numaralarını ve parolaları mesaj saklanmadan önce gizler |
| `databaseId` | Konuşmaları saklayan kendi veritabanınız, `storage.databases` içinden biri; `null` yalnızca wizmoni'de saklar |
| `localDays` | Kendi veritabanınız varken wizmoni'nin de kaç günlük mesaj tuttuğu |

Daha az saklamayı seçerseniz artık saklanmayanlar birkaç dakika içinde kalıcı olarak silinir. Veritabanları konsolda bağlanır, çünkü bunun için parolaları gerekir.

### Bir kişiyi silmek

```ts
const gone = await bot.contacts.delete('+31 6 1234 5678', { tickets: true });
console.log(gone.conversations, gone.tickets);
```

Bu, botun bir kişi hakkında bildiği her şeyi siler, kendi veritabanınızdakileri de: konuşmalar ve dosyalar, akışlarda verdiği cevaplar ve açık sohbetler. WhatsApp'ta telefon numarasını, sitede kendi kullanıcınızın kimliğini verin. `tickets: true` onun için açılmış talepleri de siler ve `tickets:write` iznini gerektirir.

## Botlarınızın olayları

Nasıl abone olunacağı ve hiçbir şeyin nasıl kaçırılmayacağı [Olaylar](../02-server.md#olaylar) başlığındadır. Botlarınızınkiler şunlardır:

```ts
const subscription = wizmoni.events.subscribe({
  on: {
    'conversation.updated': async ({ conversation }) => {
      if (conversation.status === 'handoff') await tellTheTeam(conversation);
    },
    'ticket.updated': ({ ticket }) => console.log(ticket.number, ticket.status, ticket.assignee),
    'meeting.updated': ({ meeting }) => console.log(meeting.title, meeting.status),
  },
});

process.once('SIGTERM', () => subscription.close());
await subscription.done;
```

| Olay | Ne zaman |
|---|---|
| `message.created` | Biri yazdı: bir kişi, bot ya da ekibiniz |
| `message.updated` | Bir WhatsApp mesajı iletildi, okundu ya da iletilemedi, veya bir cevap puanlandı |
| `conversation.updated` | Bir konuşma ekibe geçti, bota döndü ya da bitti |
| `conversation.deleted` | Biri bir konuşmayı sildi, ya da botun saklama süresi doldu |
| `ticket.created`, `ticket.updated`, `ticket.commented` | Bir talep açıldı, alındı, çözüldü ya da cevaplandı |
| `meeting.updated` | Bot bir görüşmeye girdi ya da çıktı, veya notlar hazır |

Anahtarın `events:read` iznine ve her olay için konusunu okuma iznine ihtiyacı vardır: `conversations:read`, `tickets:read` ya da `meetings:read`.

## Kodunuzu test etmek

`DemoServer`, bellekte yaşayan ve botlarınızın her çağrısını bilen uydurma bir wizmoni'dir; kodunuz wizmoni ve anahtar olmadan çalışır:

```ts
import { Wizmoni } from '@wizmoni/sdk';
import { DemoServer } from '@wizmoni/sdk/demo';

const demo = new DemoServer({ language: 'tr', answer: ({ text }) => (text.includes('saat') ? '9 ile 18 arasında açığız.' : 'Ekibe sorayım.') });
const bot = new Wizmoni(demo.server).bot('demo');

const answer = await bot.ask('Çalışma saatleriniz nedir?');
const ticket = await bot.tickets.create({ title: 'Fatura sayfası boş', reference: 'vaka-12' });
demo.desk.teamComments(ticket.id, 'Bulduk, bu akşam düzeliyor.');
```

`demo.desk` geri kalan herkesi oynar: `personWrites()` WhatsApp'taki ya da sitenizdeki müşteridir, `teamComments()` ve `teamMoves()` Slack'teki ekibinizdir, `endCall()` da toplantıyı bitirir. Hepsi [olay](#botlarınızın-olayları) olarak gelir; olayları dinleyen kodunuzu da test edebilirsiniz.

Her cevabı kendiniz belirlemek için [kendi `fetch` fonksiyonunuzu verin](../02-server.md#testlerinizde).

<!-- foot -->
← Önceki: [React ve diğerleri](04-react.md) · [Dokümantasyon](../README.md) · Sonraki: [WhatsApp, Slack ve Google Meet](06-channels.md) →
<!-- /foot -->
