<!-- nav -->
[wizmoni SDK](../../README.tr.md) · [Dokümantasyon](README.md) · [English](../en/01-start.md)
<!-- /nav -->

# Başlangıç

wizmoni'nin sunucunuzda yapabildiklerini kendi yazılımınız da kullanabilir: tek paket, tek adres ve sizin yönettiğiniz anahtarlar.

## Nasıl çalışır

[wizmoni](https://github.com/ChessWizard/wizmoni/blob/main/README.tr.md)'niz, işin yapıldığı ve verinin durduğu yerde kalır. Konsolunun yanında bir API sunucusu çalışır; SDK bir sayfadan ya da bir sunucudan onunla konuşur:

```
sayfanız     ── yayınlanabilir anahtar ──┐
                                         ├──►  wizmoni'nizin API sunucusu
sunucunuz    ── gizli anahtar ───────────┘
```

Arada başka bir şey yoktur: bizde açılacak bir hesap da, telemetri de, başka bir sunucu da.

## Bölümler

wizmoni'nin dışarıdan kullanılabilen her özelliği SDK'nin bir bölümüdür; burada kendi sayfaları, konsolda kendi stüdyosu vardır:

| Bölüm | Yazılımınıza ne getirir |
|---|---|
| [Botlar](bots/01-overview.md) | Sitenizde bir sohbet, kendi kodunuzda cevaplar, WhatsApp mesajları, Slack bildirimleri ve talepleri, Google Meet notları ve olduğu anda her konuşma |

Botlar ilk bölümdür. Diğerleri SDK'nin yeni sürümleriyle gelir ve bu sayfadaki her şey onlar için de aynı kalır: paket, istemci, anahtarlar ve hatalar. Bir kez kurduğunuz, hepsi için kurulmuş olur.

## Gerekenler

- Ulaşabildiğiniz bir wizmoni, 0.1.0-beta.20 ya da daha yenisi.
- Onun API sunucusu. wizmoni'nin `.env` dosyasında `WIZMONI_API=on` yazıp yeniden başlatın; **Ayarlar → API** ekranında **Çalışıyor** görünür.

Elinizde wizmoni yok mu? [Demo](#wizmoni-olmadan-denemek) onsuz da çalışır.

## İlk adımlar

**1. Bir anahtar oluşturun**: **Ayarlar → API → Yeni anahtar**. Yayınlanabilir anahtarın yeri bir sayfa, gizli anahtarınki bir sunucudur; aralarındaki farkı [Güvenlik ve gizlilik](03-security.md#i̇ki-anahtar) anlatır.

**2. Paketi kurun:**

```bash
npm install @wizmoni/sdk
```

**3. Merhaba deyin.** Bu kod wizmoni'ye gizli anahtarınızın neler yapabildiğini sorar:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.ornek.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});

const key = await wizmoni.key();
console.log(`${key.name} şunları yapabilir: ${key.scopes.join(', ')}`);
```

Buradan bir bölümle, örneğin [Botlar](bots/01-overview.md) ile devam edin ya da istemciyi [Sunucudan kullanım](02-server.md) sayfasında okuyun. Bir sayfa için sunucu bile gerekmez: [sitenizde bir sohbet](bots/01-overview.md#sitenizde-bir-sohbet) tek bir script etiketidir.

## Kodu konsola yazdırmak

Konsolun **SDK** sayfasında bütün bölümler vardır. Bir parça seçin, onu örnek bir sayfanın, telefonun ya da kanalın yanında ayarlayın ve kullandığınız teknoloji için hazır dosyaları alın: sayfalar için HTML, React, Next.js, Vue.js ve daha fazlası; sunucular için Node.js, Python, PHP, Go, C#, Java ve Ruby. Adresiniz ve anahtarlarınız içlerindedir. Ne istediğinizi anlatmanız da yeter; Claude ayarlar.

## Pakette ne var

Tek paket, birkaç kapı. Yalnızca gerekeni içe aktarın; gerisi sayfanıza hiç gelmez.

| İçe aktarma | Ne için | Nerede çalışır |
|---|---|---|
| `@wizmoni/sdk` | Her bölüm için sunucu istemcisi | Sunucu |
| `@wizmoni/sdk/chat` | Botlar: `createChat()` ve kendi çizdiğiniz sohbet için `ChatClient` | Sayfa |
| `@wizmoni/sdk/element` | Botlar: `<wizmoni-chat>` etiketi | Sayfa |
| `@wizmoni/sdk/react` | Botlar: `<WizmoniChat>` ve `useChat()` | React 18 ve sonrası |
| `@wizmoni/sdk/demo` | Tasarım, ekran görüntüsü ve testleriniz için uydurma bir wizmoni | İkisi de |
| `dist/cdn/chat.js` | Bir sayfaya gereken her şey, tek dosyada | `<script>` etiketi |

`import` ve `require` ile, her paketleyicide çalışır; tipleri içindedir. Hiçbir bağımlılığı yoktur.

- **Sunucuda:** Node.js 20 ya da daha yenisi. İstemci yalnızca `fetch` ve diğer web standartlarını kullanır, Node.js'e özgü bir şeye ihtiyaç duymaz.
- **Sayfada:** Chrome ve Edge 111, Safari 16.2, Firefox 113 ve sonrası.

## wizmoni olmadan denemek

`DemoServer`, bellekte yaşayan uydurma bir wizmoni'dir. Kodunuz onunla gerçeğiyle konuştuğu gibi konuşur ve hiçbir istek bilgisayarınızdan çıkmaz:

```ts
import { Wizmoni } from '@wizmoni/sdk';
import { DemoServer } from '@wizmoni/sdk/demo';

const wizmoni = new Wizmoni(new DemoServer({ language: 'tr' }).server);

for (const bot of await wizmoni.bots.list()) console.log(bot.name);
```

Bir sayfada aynı işi sohbet için `createDemo()` yapar:

```ts
import { createChat } from '@wizmoni/sdk/chat';
import { createDemo } from '@wizmoni/sdk/demo';

createChat({ ...createDemo({ language: 'tr' }), preset: 'candy', layout: 'popup' });
```

Gerisi [örneklerde](../../examples/README.md): kopyalanacak küçük programlar, SDK'nin tamamını kullanan [Acme](../../examples/README.md#acme) mağazası ve her temayı, her düzeni gösteren bir galeri.

<!-- foot -->
[Dokümantasyon](README.md) · Sonraki: [Sunucudan kullanım](02-server.md) →
<!-- /foot -->
