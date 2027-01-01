<!-- nav -->
[wizmoni SDK](../../README.tr.md) · [Dokümantasyon](README.md) · [English](../en/02-server.md)
<!-- /nav -->

# Sunucudan kullanım

wizmoni'nin dışarıdan yapabildiği her şey için tek istemci. Gizli anahtarı o taşır; bu yüzden yeri bir sunucudur, asla bir sayfa değil.

## İstemci

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.ornek.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});
```

Bir tane oluşturup her yerde onu kullanın. Ortam değişkeni varsa seçeneği yazmanız gerekmez:

| Seçenek | Ortam değişkeni | Yazılmazsa |
|---|---|---|
| `apiUrl` | `WIZMONI_API_URL` | Gerekli |
| `secretKey` | `WIZMONI_SECRET_KEY` | Gerekli |
| `publishableKey` | `WIZMONI_PUBLISHABLE_KEY` | Yalnızca [sohbet oturumları](bots/02-web-chat.md#giriş-yapmış-kişiler) için gerekir |
| `timeoutMs` | | Bir deneme için bir dakika, soru için üç dakika |
| `maxRetries` | | 2 |
| `fetch` | | Çalışma ortamınınki |

Eksik adres ya da anahtar ilk çağrıda bildirilir; bu yüzden derleme sırasında kodunuz onlar olmadan da yüklenebilir.

## Üzerinde neler var

Her bölümün istemcide kendi yeri vardır. Ne yaptığı kendi sayfalarında, nasıl davrandığı ise bu sayfadadır; çünkü o her yerde aynıdır.

| İstemcide | Ne için |
|---|---|
| `wizmoni.key()` | Anahtarın neler yapabildiği ve wizmoni'nin sürümü |
| `wizmoni.bots.list()`, `wizmoni.bot(id)` | Anahtarınızın ulaştığı botlar ve birinin yapabildiği her şey ([Botlar](bots/05-server.md)) |
| `wizmoni.sessions` | Sitenizde kimin giriş yaptığı ([Giriş yapmış kişiler](bots/02-web-chat.md#giriş-yapmış-kişiler)) |
| `wizmoni.events` | wizmoni'de olanlar, olduğu anda ([Olaylar](#olaylar)) |

`wizmoni.bot(id)` bir şey göndermez; gereken her yerde çağırabilirsiniz.

## Listeler

Liste, siz kullandıkça okunur. `await` ilk sayfayı verir, `for await` hepsini dolaşır, `.all(100)` en fazla yüz tanesini toplar:

```ts
const first = await bot.conversations.list();
const hundred = await bot.conversations.list().all(100);

for await (const conversation of bot.conversations.list()) console.log(conversation.title);
```

## Olaylar

wizmoni'de olanlar, olduğu anda. Dışarıya açmanız gereken bir webhook yoktur; programınız bağlanır ve hattı açık tutar.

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

Her bölümün kendi olayları vardır; botlarınki [Botlarınızın olayları](bots/05-server.md#botlarınızın-olayları) başlığındadır. Anahtarın `events:read` iznine ve her olay için konusunu okuma iznine ihtiyacı vardır.

**Hiçbir şeyi kaçırmamak.** Hat koparsa kendisi yeniden bağlanır ve kaldığı yerden sürer. Programınız kapalıyken olanları da almak için imleci saklayıp geri verin; olaylar yedi gün tutulur.

```ts
wizmoni.events.subscribe({
  after: await db.get('cursor'),
  onCursor: (cursor) => db.set('cursor', cursor),
  on: { 'message.created': ({ message }) => archive(message) },
});
```

İşleyiciler sırayla çalışır, `onCursor` her birinden sonra çağrılır. Programınız tam arada durursa bir olay iki kez gelebilir; işleyiciniz aynı işi ikinci kez yapınca zarar vermesin, `event.id` bunun için işe yarar. `wizmoni.events.stream()` aynısını döngü olarak, `wizmoni.events.list()` tek sayfa olarak verir; `types` belirtmezseniz ikisi de anahtarın okuyabildiği her olayı getirir.

## Bir şey ters gittiğinde

SDK'nin fırlattığı her şey bir `WizmoniError`'dır. Mesaja göre değil, hiç değişmeyen `code` değerine göre karar verin:

```ts
import { isApiError, isConnectionError } from '@wizmoni/sdk';

try {
  await bot.whatsapp.send('+31612345678', 'Siparişiniz hazır.');
} catch (error) {
  if (isApiError(error, 'whatsapp_window_closed')) await sendTemplateInstead();
  else if (isApiError(error, 'rate_limited')) console.log(`${error.retryAfter} saniye sonra yeniden`);
  else if (isConnectionError(error)) console.log('wizmoni adresine ulaşılamadı');
  else throw error;
}
```

API hatasında ayrıca `status`, `type`, `param` (isteğin hangi parçasıyla ilgili olduğu), `detail` (Slack'in ya da WhatsApp'ın söylediği) ve wizmoni'nin logundaki satıra götüren `requestId` bulunur. Kodların listesi tiplerde ve [OpenAPI dosyasındadır](../../api/openapi.json).

### Kendiliğinden yinelenenler

İstemci, işe yarayacaksa bekleyip yeniden dener: bağlantı koptuğunda, wizmoni yeniden başlarken ve bir sınıra ulaşıldığında `Retry-After` ne kadar diyorsa o kadar. 30 saniyeden uzun beklemez; o zaman hatayı alırsınız.

**Hiçbir şey iki kez gönderilmez.** Bir şey gönderen ya da açan istek bir kimlik taşır ve wizmoni aynı kimliği bir kez işler. Programınız yeniden başlasa da emin olmak için kimliği kendiniz verin:

```ts
await bot.whatsapp.send('+31612345678', 'Siparişiniz hazır.', { idempotencyKey: `ready:${order.id}` });
```

Bir gün içinde aynı anahtar ilk cevabı yeniden verir.

### Durdurmak ve beklemek

Her çağrı `signal`, `timeoutMs` ve `maxRetries` alır:

```ts
const answer = await bot.ask('Uzun bir soru', { signal: AbortSignal.timeout(20_000), maxRetries: 0 });
```

## Testlerinizde

`@wizmoni/sdk/demo` içindeki `DemoServer`, bellekte yaşayan ve her çağrıyı bilen uydurma bir wizmoni'dir; kodunuz wizmoni ve anahtar olmadan çalışır. Bir bölüm için neler oynayabildiği o bölümün sayfalarındadır; botlar için [Kodunuzu test etmek](bots/05-server.md#kodunuzu-test-etmek).

Her cevabı kendiniz belirlemek için kendi `fetch` fonksiyonunuzu verin. Hiçbir istek bilgisayarınızdan çıkmaz:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.test',
  secretKey: 'wzsk_test',
  fetch: async () => Response.json({ text: 'İki gün.', handedOff: false, handoffReason: null, sources: [], usage: { model: null, inputTokens: 0, outputTokens: 0, milliseconds: 1 } }),
});
```

<!-- foot -->
← Önceki: [Başlangıç](01-start.md) · [Dokümantasyon](README.md) · Sonraki: [Güvenlik ve gizlilik](03-security.md) →
<!-- /foot -->
