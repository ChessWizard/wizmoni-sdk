# <img src="docs/assets/icon.png" alt="" width="34" align="top"> wizmoni SDK

**wizmoni'de kurun. Kendi ürününüzde yayınlayın. Baştan sona size benzesin.**

[wizmoni](https://github.com/ChessWizard/wizmoni/blob/main/README.tr.md), kendi sunucunuzda çalışan açık kaynaklı kontrol odasıdır. Bu SDK onun yapabildiklerini konsoldan çıkarıp geliştirdiğiniz her şeye taşır: sitenize, uygulamanıza, sunucunuza ve ekibinizin zaten çalıştığı araçlara. Bir şeyi bir kez kurarsınız; kendi kodunuz onu kullanır, dinler, üzerine ekler ve ona sizin yüzünüzü verir.

**Bölümlerden** oluşur; wizmoni'nin dışarıdan kullanabildiğiniz her özelliği için bir tane. İlki **Botlar**: sitenize benzeyen bir sohbet, kendi yazılımınızın içinde cevaplar, sunucunuzdan WhatsApp, Slack ve Google Meet.

**Birlikte çalıştıkları:** düz bir script etiketi, npm, React, Next.js, Vue, Svelte, Angular ve Node.js. Tipleri baştan sona hazır, hiçbir bağımlılığı yok ve yalnızca kendi wizmoni'nizle konuşur.

[![CI](https://github.com/ChessWizard/wizmoni-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/ChessWizard/wizmoni-sdk/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/%40wizmoni%2Fsdk?logo=npm)](https://www.npmjs.com/package/@wizmoni/sdk)
[![Types](https://img.shields.io/npm/types/%40wizmoni%2Fsdk?logo=typescript&logoColor=white)](https://www.npmjs.com/package/@wizmoni/sdk)
[![Bağımlılık yok](https://img.shields.io/badge/dependencies-0-2ea44f)](package.json)
[![License](https://img.shields.io/github/license/ChessWizard/wizmoni-sdk)](LICENSE)

[**Canlı deneyin**](https://chesswizard.github.io/wizmoni-sdk/) · [Başlayın](#başlayın) · [Bölümler](#bölümler) · [Botlar](#botlar) · [Pakette ne var](#pakette-ne-var) · [Dokümantasyon](docs/tr/README.md) · [Değişiklikler](CHANGELOG.tr.md) · [Katkı](CONTRIBUTING.md) · [English](README.md)

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/sdk-tr-dark.gif"><img alt="Birkaç satır kod ve sonucu: mağaza sayfasında bir sohbet, telefonda bir WhatsApp mesajı, Slack’te bir talep ve geri gelen olaylar" src="docs/assets/sdk-tr.gif"></picture>

## Başlayın

```bash
npm install @wizmoni/sdk
```

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({ apiUrl: 'https://wizmoni.ornek.com', secretKey: process.env.WIZMONI_SECRET_KEY });
```

Bir sunucuda kurulumun tamamı bu kadardır ve her bölüm için geçerlidir. Bir sayfada tek bir script etiketi yeter, sunucu gerekmez. Anahtarlar konsolda **Ayarlar → API** altında oluşturulur.

**Kodu konsol yazsın.** wizmoni'nin **SDK** sayfası her bölümü örnek sayfalarda, telefonlarda ve kanallarda gösterir. Bir parçayı orada ayarlayın ya da ne istediğinizi Claude'a anlatın, son hâliyle deneyin ve düz HTML'den Next.js'e, Python ve Go'ya, kullandığınız teknoloji için hazır dosyaları sizin değerlerinizle alın.

**Henüz wizmoni'niz yok mu?** [Canlı galeriyi](https://chesswizard.github.io/wizmoni-sdk/) açın: bütün temalar, düzenler ve seçenekler tarayıcınızda cevap verir, kodu da hazırdır. Aynı uydurma wizmoni tasarım ve testleriniz için pakette de vardır ([wizmoni olmadan denemek](docs/tr/01-start.md#wizmoni-olmadan-denemek)).

→ [Başlangıç](docs/tr/01-start.md) · [Sunucudan kullanım](docs/tr/02-server.md)

## Bölümler

| Bölüm | Yazılımınızda | Kılavuz |
|---|---|---|
| 🤖 **Botlar** | Sitenizde bir sohbet, kodunuzda cevaplar, WhatsApp, Slack ve Google Meet, olduğu anda her konuşma | [Botlar](docs/tr/bots/01-overview.md) |

wizmoni'nin diğer özellikleri SDK'nin yeni sürümleriyle bölüm bölüm gelir. Paket, istemci, anahtarlar ve hatalar ortaktır; bugün kurduğunuz olduğu gibi kalır.

Bir özellik, konsolun dışında içinde olduğundan fazlasını yapabilir:

- **Sizin tasarımınız.** Görünen her parça son rengine kadar biçimlendirilir ya da yalnızca mantığı alınıp baştan çizilir.
- **Sizin insanlarınız.** Kimin giriş yaptığını sunucunuz söyler, wizmoni onları tanır.
- **Arada sizin kodunuz.** Olan her şey bir olay olarak gelir; dışarıya bir adres açmanız gerekmez. Bağlantı koparsa kaldığı yerden sürer.
- **Sizin testleriniz.** Aynı uydurma wizmoni test takımınızda da çalışır; anahtarsız ve ağsız.

Beklemesi gerekince bekler, güvenliyse yeniden dener, aynı şeyi asla iki kez göndermez.

## Botlar

Bir botu wizmoni'de bir kez kurarsınız: adını, bilgisini, neleri görebileceğini. Bu bölüm onu insanların zaten olduğu yerde çalıştırır.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/chat-tr-dark.gif"><img alt="Bir mağaza sayfasında sohbet: bir soru tabloyla cevaplanıyor, sonra tema, renk ve düzen değişiyor" src="docs/assets/chat-tr.gif"></picture>

### Bir dakikada sohbet

wizmoni'de bir bota **Web sohbeti** ekleyin. Konsolun **SDK** sayfası onu örnek bir sayfada gösterir, her şeyini ayarlatır ve düz HTML'den Next.js'e, siteniz için gereken dosyaları sizin değerlerinizle yazar. En kısa haliyle, `</body>` etiketinden önceki şu satırlardır:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.ornek.com"
  data-bot="BOT_ID"
  data-publishable-key="wzpk_ANAHTAR"
></script>
```

Ya da npm'den:

```bash
npm install @wizmoni/sdk
```

```ts
import { createChat } from '@wizmoni/sdk/chat';

createChat({ apiUrl: 'https://wizmoni.ornek.com', bot: 'BOT_ID', publishableKey: 'wzpk_ANAHTAR' });
```

```tsx
import { WizmoniChat } from '@wizmoni/sdk/react';

export const Help = () => <WizmoniChat apiUrl="https://wizmoni.ornek.com" bot="BOT_ID" publishableKey="wzpk_ANAHTAR" />;
```

Henüz wizmoni'niz yok mu? Bu, sayfanın içinde yaşar ve kendi başına cevap verir; denemek, tasarlamak ve test etmek için:

```ts
import { createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';

createChat({ ...createDemo({ language: 'tr' }), preset: 'candy' });
```

Cevapları tablo ve kodla birlikte yazılırken gösterir, fotoğraf ve dosya alır, kişiyi hatırlar, kendiliğinden yeniden bağlanır, bot bilmediğinde ekibinizi çağırır ve altı dil konuşur. Telefonda ekranı kaplar; klavye ve ekran okuyucuyla da aynı iyilikte çalışır.

→ [Botlar](docs/tr/bots/01-overview.md) · [Sitede sohbet](docs/tr/bots/02-web-chat.md) · [React ve diğerleri](docs/tr/bots/04-react.md)

### Kendinize göre yapın

**On iki tema**; her birinin açık ve koyu halde kendi biçimleri ve kendi yüzü var:

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/themes-tr-dark.jpg"><img alt="On iki tema: Aurora, Classic, Minimal, Midnight, Paper, Glass, Candy, Forest, Sunset, Terminal, Brutal ve Contrast" src="docs/assets/themes-tr.jpg"></picture>

**Altı düzen**: köşede, ortada, kenar boyunca, soru sorulan bir satır olarak, sayfanızın içinde ya da başlı başına bir sayfa. Kapalı sohbet bir köşede ya da başka her yerde durabilir; izin verirseniz insanlar onu istedikleri yere sürükler.

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/layouts-tr-dark.jpg"><img alt="Altı düzen: bubble, popup, sidebar, bar, inline ve page" src="docs/assets/layouts-tr.jpg"></picture>

**Kendi logonuz** isterseniz yüzün yerine geçer: bir resim, GIF ya da kısa bir film; kendi boyutu, biçimi ve hareketiyle.

**Tek bir renk yeter**, gerisi ona uyar. İsterseniz her rengi, yazı tipini, boyutu ve köşeyi ayrı ayrı değiştirin: seçenek, öznitelik ya da her zaman son sözü söyleyen kendi CSS'iniz olarak.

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

Kendi düğmenizi, başlığınızı, karşılamanızı ve mesajlarınızı koyun ya da yalnızca mantığını alıp her şeyi `ChatClient` veya `useChat()` ile kendiniz çizin.

→ [Tasarım](docs/tr/bots/03-design.md) · [Her seçeneğiyle galeri](https://chesswizard.github.io/wizmoni-sdk/)

### Sunucunuzdan botlar

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({ apiUrl: 'https://wizmoni.ornek.com', secretKey: process.env.WIZMONI_SECRET_KEY });
const bot = wizmoni.bot('BOT_ID');
```

**Sorun**, cevabın hepsini birden ya da her kelimesini geldiği an alın:

```ts
const answer = await bot.ask('Teslimat ne kadar sürer?');

for await (const words of bot.stream('Lambaları anlat').text()) process.stdout.write(words);
```

**WhatsApp**: metin, fotoğraf, belge, buton, liste ve şablon. Kişi cevap verince bot kendiliğinden devam eder.

```ts
await bot.whatsapp.send('+31612345678', {
  type: 'buttons',
  text: 'Teslimat için yarın uygun mu?',
  buttons: [{ id: 'yes', label: 'Evet' }, { id: 'later', label: 'Başka bir gün' }],
});
```

**Slack**: sonradan değiştirebileceğiniz bildirimler, ekibinizin orada aldığı ve cevapladığı talepler.

```ts
const notice = await bot.slack.notify({ title: 'Gece aktarımı', text: 'Başladı…', tone: 'info' });
await bot.slack.update(notice.id, { title: 'Gece aktarımı', text: '**4 dakikada** bitti.', tone: 'success' });

await bot.tickets.create({ title: 'Fatura sayfası boş', priority: 'high', reference: 'case-7' });
```

**Google Meet**: botu bir görüşmeye gönderin, neye karar verildiğini geri alın.

```ts
const meeting = await bot.meet.join('https://meet.google.com/abc-defg-hij', { title: 'Haftalık planlama' });
```

Görüşme bitince:

```ts
const { report, items } = await bot.meet.report(meeting.id);
```

**Olan her şey, olduğu anda**; dışarıya açmanız gereken bir adres yok, kaçırdığınız bir şey de olmaz:

```ts
wizmoni.events.subscribe({
  on: {
    'conversation.updated': ({ conversation }) => console.log(conversation.status),
    'ticket.commented': ({ ticket, entry }) => console.log(ticket.number, entry.text),
    'message.updated': ({ message }) => console.log(message.delivery),
  },
});
```

→ [Sunucunuzdan botlar](docs/tr/bots/05-server.md) · [WhatsApp, Slack ve Google Meet](docs/tr/bots/06-channels.md)

## Pakette ne var

Tek paket, birkaç kapı. Yalnızca gerekeni içe aktarın; gerisi sayfanıza hiç ulaşmaz.

| İçe aktarma | Nedir | Nerede çalışır |
|---|---|---|
| `@wizmoni/sdk` | Sunucu istemcisi, her bölüm için | Node.js ve diğer sunucular |
| `@wizmoni/sdk/chat` | Botlar: `createChat()` ve kendi çizeceğiniz sohbet için `ChatClient` | Sayfa |
| `@wizmoni/sdk/react` | Botlar: `<WizmoniChat>` ve `useChat()` | React 18 ve üzeri, Next.js |
| `@wizmoni/sdk/element` | Botlar: `<wizmoni-chat>` etiketi; Vue, Svelte, Angular ve düz HTML için | Sayfa |
| `@wizmoni/sdk/demo` | Tasarım ve test için uydurma bir wizmoni | İkisi de |
| `dist/cdn/chat.js` | Bir sayfa için her şey tek dosyada; [jsDelivr](https://www.jsdelivr.com/package/npm/@wizmoni/sdk), unpkg ya da kendi sunucunuzdan | `<script>` etiketi |

- **Küçük.** Sohbetin tamamı sıkıştırılmış hâlde 62 kB'ın, yalnızca istemci 12 kB'ın altında kalır. Her sürüm bu sınırlara göre ölçülür.
- **Her yerde.** Sunucuda Node.js 20 ve üzeri; sayfada Chrome ve Edge 111, Safari 16.2, Firefox 113 ve üzeri. `import` ve `require` ile, her paketleyicide çalışır.
- **Tipli.** Her çağrının, olayın ve hatanın TypeScript tipleri paketin içindedir.

## Baştan güvenli

- **İki anahtar.** Sayfadaki yayınlanabilir anahtar yalnızca ziyaretçinin kullanabileceğini, yalnızca sitelerinizde açar. Sunucunuzdaki gizli anahtar yalnızca işaretlediklerinizi yapar. Karıştırılırsa hemen reddedilir.
- **Kimin kim olduğunu sunucunuz söyler.** Giriş yaptırdığınız kişiler kendi oturumlarını alır; kimse onların yerine geçemez.
- **Arka planda bir şey yok.** Telemetri yok, çerez yok, başka sunucu yok. İsterseniz script dosyasını da kendiniz barındırın.

→ [Güvenlik ve gizlilik](docs/tr/03-security.md)

## Gerekenler

API sunucusu açık (`WIZMONI_API=on`), 0.1.0-beta.20 ya da daha yeni, size ait bir [wizmoni](https://github.com/ChessWizard/wizmoni/blob/main/README.tr.md#bir-dakikada-dene). Açık kaynaklıdır ve kendi sunucunuzda çalışır.

### Sürümler

| Kurulum | Ne gelir |
|---|---|
| `npm install @wizmoni/sdk` | En yeni kararlı sürüm; o çıkana kadar en yeni beta |
| `npm install @wizmoni/sdk@beta` | Kararlı sürüm çıktıktan sonra en yeni beta |
| `npm install @wizmoni/sdk@0.1.0-beta.1` | Tam olarak bu sürüm; kalıcı sayfalar ve sunucular için |

SDK beta aşamasında: sürümler arasında adlar değişebilir; değişirse [değişiklik listesi](CHANGELOG.tr.md) söyler.

## Topluluk

- wizmoni'nin kendisi: [GitHub](https://github.com/ChessWizard/wizmoni/blob/main/README.tr.md) ve [Docker Hub](https://hub.docker.com/r/chesswizard07/wizmoni) üzerindeki imajı.
- Sorular ve fikirler: wizmoni'nin [Discussions](https://github.com/ChessWizard/wizmoni/discussions) sayfası.
- Hatalar ve istekler: [Issues](https://github.com/ChessWizard/wizmoni-sdk/issues/new/choose).
- Yardım etmek ister misiniz? [CONTRIBUTING.md](CONTRIBUTING.md) dosyasını okuyun.
- Güvenlik sorunları: [SECURITY.md](SECURITY.md) dosyasında anlatıldığı gibi, özel olarak.

SDK işinize yarıyorsa bir ⭐ başkalarının da onu bulmasına yardım eder.

## Lisans

Apache License 2.0 — [LICENSE](LICENSE).
