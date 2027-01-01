<!-- nav -->
[wizmoni SDK](../../README.tr.md) · [Dokümantasyon](README.md) · [English](../en/03-security.md)
<!-- /nav -->

# Güvenlik ve gizlilik

Biri sayfa, biri sunucu için iki anahtar, neyin ters gidebileceğini belirler. Bu sayfa hangisinin hangisi olduğunu ve yayına çıkmadan önce başka neleri ayarlayacağınızı anlatır.

## İki anahtar

| | Yayınlanabilir anahtar `wzpk_…` | Gizli anahtar `wzsk_…` |
|---|---|---|
| Yeri | Sayfa; herkes görebilir | Sunucunuz, bir ortam değişkeni |
| Ne açar | Yalnızca seçtiğiniz botların sohbetini, yalnızca listelediğiniz sitelerde | Oluştururken işaretledikleriniz |
| Dışarı sızarsa | Yapılacak bir şey yok | Hemen iptal edip yenisini oluşturun |

SDK sık yapılan hataya karşı uyanıktır: `new Wizmoni()` bir sayfada başlamayı, `createChat()` gizli anahtarı, wizmoni de tarayıcıdan gelen gizli anahtarı reddeder.

- Her program için yalnızca gereken izinlerle ayrı bir anahtar oluşturun.
- Bir anahtar botlarla, sunucularınızın adresleriyle ve bir tarihle sınırlanabilir.
- Anahtarı kesintisiz değiştirmek için önce yenisini oluşturun, ona geçin, sonra eskisini iptal edin.

## Kim yazıyor

Ziyaretçi tanınmayan biridir. Yayınlanabilir anahtar yalnızca sayfanın hangi sitede olduğunu gösterir; bir program da sayfaymış gibi davranabilir. Bu yüzden ziyaretçinin söylediklerini kanıtlanmamış sayın ve sunucunuzun giriş yaptırmadığı birine botun hesap bilgisi vermesine asla izin vermeyin.

Kanıt, [oturumdur](bots/02-web-chat.md#giriş-yapmış-kişiler): sunucunuz onu gizli anahtarla, tek bir kişi ve tek bir bot için ister. Aksini söylemezseniz bir saat sonra biter, tarayıcı onu yalnızca yayınlanabilir anahtarınızın sitelerinde kullanabilir ve `sessions.revokeUser()` bir kişinin tüm sohbetlerini birden kapatır. Hazır `sessions.handler()` yalnızca kendi sitenize yanıt verir: başka bir sitenin tarayıcıya gönderttiği istek reddedilir.

**Kişiyi kendi girişinizden alın.** Sayfanın gönderdiği herhangi bir `id` için oturum açan bir adres, herkesin herkesin konuşmalarını okumasına yol açar.

## Content-Security-Policy

Sıkı bir politikanız varsa wizmoni'nin adresine ve kullanıyorsanız CDN'e izin verin:

```
script-src  'self' https://cdn.jsdelivr.net;
connect-src 'self' https://wizmoni.ornek.com;
img-src     'self' blob: https://wizmoni.ornek.com;
media-src   'self' https://wizmoni.ornek.com;
```

- `blob:` insanların gönderdiği fotoğrafları gösterir. `img-src` altındaki wizmoni adresi konsolda yüklenen bir logo içindir, `media-src` ise yalnızca film olan bir logo için gerekir. Logonuz başka bir sitedeyse onun adresini ekleyin.
- Sayfanın içine yazılmış bir script, örneğin `createChat` çağıran bir tane, başka her script gibi politikanızdaki nonce'u ya da özetini (hash) ister. Yalnızca script etiketi bunu istemez.
- Stiller için bir şey gerekmez: sohbet onları sayfanızda `<style>` olarak değil, kendi stil sayfaları olarak getirir. Yalnızca 16.4 öncesi Safari bir nonce ister; onu `nonce` seçeneğiyle ya da script etiketinde her zamanki öznitelikle verin.
- Sohbet `eval` ve çerçeve kullanmaz.

## Script dosyası

`@latest` olan adres her zaman en yeni sürümü yükler. Yayındaki bir sitede sürümü sabitleyin ve dosyayı tarayıcıya kontrol ettirin:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@0.1.0-beta.1/dist/cdn/chat.js"
  integrity="sha384-SÜRÜM_SAYFASINDAKİ_ÖZET"
  crossorigin="anonymous"
  data-api-url="https://wizmoni.ornek.com"
  data-bot="BOT_ID"
  data-publishable-key="wzpk_ANAHTAR"
></script>
```

Her [sürüm](https://github.com/ChessWizard/wizmoni-sdk/releases) kendi dosyasının özetini gösterir.

### Kendiniz barındırmak

Dosyanın başka hiçbir şeye ihtiyacı yoktur; kendi sunucunuzda durabilir. O zaman sizden ve wizmoni'nizden başka hiçbir yerden bir şey yüklenmez:

```bash
npm install @wizmoni/sdk
cp node_modules/@wizmoni/sdk/dist/cdn/chat.js public/
```

```html
<script async src="/chat.js" data-api-url="https://wizmoni.ornek.com" data-bot="BOT_ID" data-publishable-key="wzpk_ANAHTAR"></script>
```

Dosya her sürümün ekinde de bulunur.

## Ne, nerede saklanır

| Nerede | Ne |
|---|---|
| wizmoni, kendi sunucunuzda | Konuşmalar ve dosyalar |
| Tarayıcı, `localStorage` | Tanınmayan ziyaretçinin kendi sohbetinin anahtarı, son konuşma ve sohbetin sürüklendiği yer |
| Tarayıcı, `sessionStorage` | Sohbetin görünümü; sonraki sayfada hemen gelsin diye |

- Sohbetin görünümü ve sürüklendiyse yeri dışında, biri yazmadan önce hiçbir şey saklanmaz.
- `remember: false` ile her şey sekmeyle birlikte biter. `client.signOut()` sohbeti kapatır ve tarayıcıdan siler.
- Çerez yoktur, sayaç yoktur, wizmoni'nizden başka kimseye çağrı yoktur.
- Bota, kişinin bulunduğu sayfanın adresi `?` sonrası olmadan söylenir. `page: false` bunu da söylemez.
- `privacyUrl` yazma yerinin altında gizlilik bildiriminize bir bağlantı gösterir.
- Birinin verisini silmek için `bot.contacts.delete(id)` çağırın ([Bir kişiyi silmek](bots/05-server.md#bir-kişiyi-silmek)). Konuşmaların ne kadar saklanacağına da botun sahibi karar verir; `bot.storage` bunu gösterir.

## Botun yazdıkları

Cevaplar Markdown'dır ve sohbet onları kendisi öğelere çevirir; cevaptaki HTML yazı olarak kalır. Bağlantılar yalnızca `https:`, `http:`, `mailto:` ve `tel:` için çalışır. Başka sitelere gidenler yeni sekmede açılır ve kişinin nereden geldiğini söylemez; cevaptaki resimler de bağlantıya dönüşür, böylece kimin okuduğunu başka bir sunucu öğrenmez. Mesajları kendiniz çiziyorsanız böyle bırakın: `MarkdownView` ya da React'te `MessageText` kullanın, `item.text` değerini asla `innerHTML` içine koymayın.

## Bir sorun bildirmek

Bulduğunuz bir açığı lütfen [özel olarak](../../SECURITY.md) bildirin.

<!-- foot -->
← Önceki: [Sunucudan kullanım](02-server.md) · [Dokümantasyon](README.md) · Sonraki: [Botlar](bots/01-overview.md) →
<!-- /foot -->
