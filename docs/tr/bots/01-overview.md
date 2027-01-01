<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/01-overview.md)
<!-- /nav -->

# Botlar

Bir botu wizmoni'de bir kez kurarsınız: adını, bilgisini, neleri görebileceğini. Bu bölüm onu insanların zaten olduğu yerde çalıştırır.

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/chat-tr-dark.gif"><img alt="Bir mağaza sayfasında sohbet: bir soru tabloyla cevaplanıyor, sonra tema, renk ve düzen değişiyor" src="../../assets/chat-tr.gif"></picture>

## Onunla neler yapabilirsiniz

| Nerede | Ne | Sayfa |
|---|---|---|
| Sayfalarınızda | Size benzeyen, giriş yapmış kişileri tanıyan hazır bir sohbet | [Sitede sohbet](02-web-chat.md), [Tasarım](03-design.md) |
| Uygulamanızda | Aynı sohbet bir bileşen olarak ya da kendi tasarımınız için yalnızca mantığı | [React ve diğerleri](04-react.md) |
| Kendi yazılımınızda | Sorular ve cevaplar, okunup cevaplanacak konuşmalar ve olan biten her şey | [Sunucunuzdan botlar](05-server.md) |
| İnsanların kullandığı kanallarda | WhatsApp'ta mesaj ve şablon, Slack'te bildirim ve talep, Google Meet'ten notlar | [WhatsApp, Slack ve Google Meet](06-channels.md) |

wizmoni'nizde bir bot gerekir; nasıl kurulacağını [bot kılavuzu](https://github.com/ChessWizard/wizmoni/blob/main/docs/tr/38-bots.md) anlatır.

## Sitenizde bir sohbet

En kısa yol konsoldur: **SDK → Botlar** sayfasını açın, **Sitenizde sohbet** parçasını ve botunuzu seçin, görünümünü örnek bir sayfada ayarlayın ya da Claude'a anlatın; düz HTML'den Next.js'e, kullandığınız teknoloji için adresiniz ve anahtarınız içinde hazır dosyaları alın. Elle üç adım sürer:

**1. Kanalı ekleyin.** Konsolda botu açın, **Kanallar** sekmesinde **Web sohbeti** ekleyin. Kimlerin yazabileceğini seçin: herkes ya da yalnızca sitenizde giriş yapmış olanlar.

**2. Anahtar oluşturun.** Aynı sayfa bir **yayınlanabilir anahtar** sunar. Çalışacağı siteleri yazın; örneğin `https://magaza.ornek.com`, kendi bilgisayarınızda denemek için de `http://localhost:*`.

**3. Kodu yapıştırın.** Konsol kodu sizin değerlerinizle yazar. Yeri `</body>` etiketinin hemen öncesidir:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@latest/dist/cdn/chat.js"
  data-api-url="https://wizmoni.ornek.com"
  data-bot="BOT_ID"
  data-publishable-key="wzpk_ANAHTAR"
></script>
```

Ya da paketi kurup sohbeti kendi kodunuzdan başlatın:

```bash
npm install @wizmoni/sdk
```

```ts
import { createChat } from '@wizmoni/sdk/chat';

createChat({
  apiUrl: 'https://wizmoni.ornek.com',
  bot: 'BOT_ID',
  publishableKey: 'wzpk_ANAHTAR',
});
```

Sırada: giriş yapmış kişiler ve olaylar için [sitede sohbet](02-web-chat.md), kendi görünümünüz için [tasarım](03-design.md), [React ve diğerleri](04-react.md).

## Sunucunuzdan bir soru

**Ayarlar → API** altında bir **gizli anahtar** oluşturun ve onu yalnızca sunucuda tutun:

```ts
import { Wizmoni } from '@wizmoni/sdk';

const wizmoni = new Wizmoni({
  apiUrl: 'https://wizmoni.ornek.com',
  secretKey: process.env.WIZMONI_SECRET_KEY,
});

const answer = await wizmoni.bot('BOT_ID').ask('Teslimat ne kadar sürer?');
console.log(answer.text);
```

Konsol bunu her çağrı için Node.js, curl, Python, PHP, Go, C#, Java ve Ruby ile yazar ve önce uydurma bir mağazada denemenizi sağlar.

Sırada: [sunucunuzdan botlar](05-server.md) ve [WhatsApp, Slack ve Google Meet](06-channels.md).

## Bot olmadan

`createDemo()` sohbete, sayfanın içinde yaşayan küçük bir sunucu verir. Ne cevap vereceğine siz karar verirsiniz; aynı demo hem tasarım sunumunda hem kendi sayfanızın testlerinde işe yarar:

```ts
import { createDemo } from '@wizmoni/sdk/demo';

const demo = createDemo({
  name: 'Wizard',
  greeting: 'Merhaba! Ne arıyorsunuz?',
  starters: ['Çalışma saatleri', 'Neredesiniz?'],
  answer: ({ text }) => (text.includes('saat') ? '**9 ile 18** arası açığız.' : 'Ekibe sorayım.'),
});
```

<!-- foot -->
← Önceki: [Güvenlik ve gizlilik](../03-security.md) · [Dokümantasyon](../README.md) · Sonraki: [Sitede sohbet](02-web-chat.md) →
<!-- /foot -->
