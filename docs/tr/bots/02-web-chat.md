<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/02-web-chat.md)
<!-- /nav -->

# Sitede sohbet

Her sayfa için hazır bir sohbet penceresi: cevapları yazılırken gösterir, fotoğraf ve dosya alır, kişiyi hatırlar, gerektiğinde ekibinizi çağırır. Bu sayfa kullanımını anlatır; görünümü [Tasarım](03-design.md) sayfasındadır.

## Eklemenin üç yolu

**Script etiketi**, her sayfa ve her site aracı için. Seçenekler `data-` ile başlayan özniteliklerdir:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.ornek.com"
  data-bot="BOT_ID"
  data-publishable-key="wzpk_ANAHTAR"
  data-layout="sidebar"
></script>
```

**Bir fonksiyon**, paketleyici kullanıyorsanız. Yönetebileceğiniz öğeyi döndürür:

```ts
import { createChat } from '@wizmoni/sdk/chat';

const chat = createChat({
  apiUrl: 'https://wizmoni.ornek.com',
  bot: 'BOT_ID',
  publishableKey: 'wzpk_ANAHTAR',
  layout: 'sidebar',
});
```

**Kendi etiketi**, HTML'inizde istediğiniz yere koymak için. Etiketi aynı script tanıtır, bu kez öznitelik olmadan:

```html
<script async src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"></script>

<wizmoni-chat api-url="https://wizmoni.ornek.com" bot="BOT_ID" publishable-key="wzpk_ANAHTAR" layout="inline"></wizmoni-chat>
```

Paketleyici kullanıyorsanız o script'in yerini `import '@wizmoni/sdk/element'` alır.

React'in bir [bileşeni](04-react.md) vardır. Üç yol da aynı seçenekleri tanır: kodda `layout` olan, script'te `data-layout`, etikette `layout` olur.

Yayındaki bir sitede `latest` yerine bir sürüm yazın, örneğin `@wizmoni/sdk@0.1.0-beta.1`; böylece dosya yalnızca siz istediğinizde değişir.

## Seçenekler

Yazmadıklarınız konsoldan gelir; görünüm, sitenize dokunmadan oradan değiştirilebilir. Burada yazdığınız öne geçer.

| Seçenek | Ne yapar |
|---|---|
| `apiUrl`, `bot`, `publishableKey` | wizmoni'nin adresi, hangi bot ve bu sitenin anahtarı. Üçünü de konsol gösterir |
| `sessionUrl` ya da `getSession` | Kimin giriş yaptığı; [aşağıda](#giriş-yapmış-kişiler) |
| `name` | Sayfanız biliyorsa ziyaretçinin adı |
| `locale` | Pencerenin dili. Yazılmazsa sayfanızın dili |
| `page` | `false`, kişinin hangi sayfada olduğunu bota söylemez. `?` sonrasını bot zaten hiç görmez |
| `remember` | `false`, sekme kapanınca ziyaretçiyi unutur |
| `resumeHours` | Son konuşma bundan yeniyse onu sürdürür. Yazılmazsa 24 |
| `open` | Baştan açık; telefonlarda değil |
| `openAfterMs` | Bu kadar milisaniye sonra kendiliğinden açılır: sekme başına bir kez; telefonda hiç, daha önce açmış kişide de olmaz |
| `pages` | Nerede görüneceği; örneğin `/help/*`, /help ve altındaki her şeydir. Başına `!` koyarsanız o sayfa dışında hepsi. Öznitelikte aralarına `\|` koyun |
| `devices` | `desktop` telefonları dışarıda bırakır, `phone` yalnızca orada gösterir. Yazılmazsa her yerde |
| `target` | Yalnızca `createChat`: içine konacağı öğe ya da seçicisi |
| `starters` | Başlangıç soruları. Öznitelikte aralarına `\|` koyun |
| `teaser`, `teaserAfterMs` | Kapalı sohbetin yanındaki davet ve ne zaman görüneceği. Sayfanız onu sonradan verse de sekme başına bir kez çıkar |
| `selection` | Kişinin sayfada seçtiği metin hakkında sormayı önerir |
| `shortcut` | Ctrl K ya da ⌘ K ile açılır |
| `sound` | Kimse bakmazken cevap gelince yumuşak bir ses |
| `signInUrl`, `privacyUrl` | Giriş gerektiğinde ve yazma yerinin altında gösterilen bağlantılar |
| `texts` | Kendi kelimeleriniz; [Diller ve metinler](#diller-ve-metinler) |

Bir mesajın ne kadar uzun olabileceği ve yanında kaç dosyanın, hangi boyutta gidebileceği konsolda, web sohbetinde ve botta ayarlanır. Pencere buna uyar ve kişiye kendi dilinde söyler.

Görünümün, temadan logonuza ve sayfadaki yerine kadar kendi seçenekleri vardır; hepsi [Tasarım](03-design.md) sayfasında.

## Sayfanızdan açmak

Sayfadaki her öğe, kod yazmadan sohbeti açabilir:

```html
<button data-wizmoni-open>Bize yazın</button>
<button data-wizmoni-ask="Bir ürünü nasıl iade ederim?">İadeler</button>
```

Kodda öğenin yöntemleri vardır:

```ts
chat.open();
chat.close();
chat.toggle();
chat.ask('Küçük bir masaya hangi lamba uyar?');
chat.moveTo('90% 50%');
chat.configure({ accent: '#0f766e' });
chat.destroy();
```

`launcher: 'none'` ile siz açana kadar hiçbir şey görünmez; sohbet kendi düğmenizin arkasında durabilir. Script etiketinde öğe `Wizmoni.chat`'tir.

`async` olan bir script, geldiği anda çalışır. Başka bir script'ten yöntem çağırmadan önce onu bekleyin: `await customElements.whenDefined('wizmoni-chat')`.

Sayfada iki sohbet mi var? Düğmedeki `data-wizmoni-bot="BOT_ID"` hangisinin açılacağını söyler.

## Giriş yapmış kişiler

Ziyaretçi tanınmayan biridir. Siteniz kim olduğunu biliyorsa bunu sunucunuz söylesin: bot adını ve eklediğiniz bilgileri bilir, kişi de konuşmalarını her cihazda yeniden bulur.

**Sunucunuzda**, kim giriş yaptıysa onun oturumuyla cevap verin. Next.js, Hono, Remix ve `Request` ile `Response` konuşan diğerlerinde:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni();

export const POST = wizmoni.bot('BOT_ID').sessions.handler(async (request) => {
  const user = await currentUser(request);
  if (!user) return null;
  return { user: { id: user.id, name: user.name, email: user.email }, attributes: { plan: user.plan } };
});
```

Express ve diğerlerinde:

```ts
app.post('/api/wizmoni-session', async (request, response) => {
  const session = await bot.sessions.create({
    publishableKey: 'wzpk_ANAHTAR',
    user: { id: request.user.id, name: request.user.name, email: request.user.email },
  });
  response.json(session);
});
```

**Sayfada** bu adresi verin:

```ts
createChat({ apiUrl, bot, publishableKey, sessionUrl: '/api/wizmoni-session' });
```

Sohbet, gerektiğinde bir oturum ister, bitmeden de yenisini alır. `401` kimsenin giriş yapmadığını söyler: ziyaretçiler yine yazabilir ya da bot yalnızca tanıdığınız kişilerle konuşuyorsa `signInUrl` görünür.

- Kişiyi kendi girişinizden alın, sayfanın gönderdiğinden asla almayın. Yoksa herkes başkasının konuşmalarını okuyabilir.
- Sayfa açıkken biri giriş ya da çıkış yaparsa sohbete söyleyin: girişten sonra `chat.client?.identityChanged()`, çıkıştan sonra `chat.client?.signOut()`. Sunucunuzda `bot.sessions.revokeUser(user.id)` bir kişinin tüm sohbetlerini kapatır.

## Sohbette olanlar

```ts
chat.on('message', (message) => console.log(message.author, message.text));
chat.on('conversation', ({ status }) => status === 'handoff' && track('needs a person'));
chat.on('problem', ({ code }) => console.warn(code));
```

| Olay | Ne zaman |
|---|---|
| `ready` | Sohbet sayfada; botun ayarlarını taşır |
| `open`, `close` | Pencere açıldı ya da kapandı |
| `message` | Bot ya da ekibiniz yazdı |
| `conversation` | Bir konuşma başladı, ekibinize geçti, geri döndü ya da bitti |
| `move` | Biri düğmeyi ya da pencereyi sürükledi. Hangi parça olduğunu (`part`) ve yeni yerini (`position`) taşır; yerine döndüyse null |
| `problem` | Bir şey çalışmadı |

Bunlar aynı zamanda `wizmoni:message` gibi adlarla DOM olaylarıdır ve sayfada yukarı doğru yükselir: `document.addEventListener('wizmoni:open', …)`.

## Diller ve metinler

Pencere İngilizce, Türkçe, Almanca, Fransızca, İspanyolca ve Arapça konuşur ve sayfanızın diline uyar. Her metni değiştirebilir, yeni bir dil ekleyebilirsiniz:

```ts
createChat({ apiUrl, bot, publishableKey, texts: { write: 'Lambalar hakkında sorun', launcher: 'Yardım ister misiniz?' } });
```

Metinlerin adları `ChatTexts` tipindedir. Botun kendi söyledikleri, konsoldaki dil ayarına uyar.

## Kendi çizdiğiniz sohbet

`ChatClient`, aynı sohbetin görünümsüz halidir: gönderir, akışı alır, yeniden bağlanır, hatırlar; durumunu siz çizersiniz.

```ts
import { ChatClient } from '@wizmoni/sdk/chat';

const client = new ChatClient({ apiUrl, bot, publishableKey });

client.subscribe(() => draw(client.getState()));
client.connect();
client.setVisible(true);
await client.load();
await client.send('Merhaba!');
```

Gösterilecek her şey durumun içindedir:

| Durumda | Nedir |
|---|---|
| `phase` | `idle`, `loading`, `ready`, `signed-out` ya da `failed` |
| `items` | Mesajlar. Yazılmakta olan cevap da bunlardan biridir ve durumu `writing` olur |
| `activity` | Botun ilk kelimeden önce yaptığı: `thinking` ya da `reading` |
| `conversation` | `status`, botun mu ekibinizin mi cevap verdiğini söyler |
| `unread`, `history`, `problem`, `config` | Kimsenin görmediği cevaplar, önceki konuşmalar, son sorun, botun ayarları |

`client` ayrıca `retry`, `rate`, `askForPerson`, `finish`, `startNew`, `openConversation`, `loadEarlier` ve `loadHistory` yöntemlerini taşır. React'te ilk beş satırı [`useChat()`](04-react.md#kendi-çizdiğiniz-sohbet) sizin yerinize yapar. Pencereyi bırakıp yalnızca [mesajları](03-design.md#kendi-parçalarınız) çizmek de mümkündür.

Bot ve ekibiniz Markdown yazar. `MarkdownView` onu, cevap daha yazılırken bile, paragraflara, listelere, tablolara ve bağlantılara çevirir; içindeki HTML yazı olarak kalır:

```ts
import { MarkdownView } from '@wizmoni/sdk/chat';

const view = new MarkdownView();
document.querySelector('#answer')?.append(view.element);

client.subscribe(() => {
  const last = client.getState().items.at(-1);
  if (last?.role === 'assistant') view.write(last.text, last.state === 'writing');
});
```

## Sohbet görünmüyorsa

Tarayıcının konsolunu açın. SDK, wizmoni'nin ne cevap verdiğini oraya yazar:

| Kod | Yapılacak |
|---|---|
| `origin_not_allowed` | Sayfanın adresini şeması ve portuyla anahtarın **Siteler** listesine ekleyin |
| `key_invalid`, `key_revoked`, `key_expired` | Yayınlanabilir anahtarı yeniden kopyalayın ya da yenisini oluşturun |
| `channel_not_ready` | Bota **Web sohbeti** ekleyin ve açın |
| `sign_in_required` | Bu bota yalnızca giriş yapanlar yazabilir: `sessionUrl` verin |
| `unexpected_response` | `apiUrl` başka bir yere gidiyor. Sonuna `/health` ekleyip tarayıcıda açın; wizmoni sürümüyle cevap verir |
| Hiçbir şey yok | Bir Content-Security-Policy dosyayı durduruyor olabilir; [Güvenlik](../03-security.md#content-security-policy) |

<!-- foot -->
← Önceki: [Botlar](01-overview.md) · [Dokümantasyon](../README.md) · Sonraki: [Tasarım](03-design.md) →
<!-- /foot -->
