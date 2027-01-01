# Değişiklikler

Her sürümün getirdikleri, en yenisi önce. Bir sürümü `npm install @wizmoni/sdk@<sürüm>` ile kurarsınız.

[English](CHANGELOG.md)

## 0.1.0-beta.1

İlk sürüm: wizmoni'nin yapabildikleri, kendi ürününüzün içinde. Bölümlerden oluşur ve ilki **Botlar** ([Başlangıç](docs/tr/01-start.md)). wizmoni 0.1.0-beta.20 ya da daha yenisi gerekir.

### Yeni

- **Siteniz için sohbet** — script etiketiyle, npm'den ya da React bileşeni olarak. Cevapları yazılırken gösterir, fotoğraf ve dosya alır, kişiyi hatırlar, sayfanıza uyar ve gerektiğinde ekibinizi çağırır ([Sitede sohbet](docs/tr/bots/02-web-chat.md)).
- **Sizin tasarımınız** — açık ve koyu halleriyle on iki tema, altı düzen ve her renk, yazı tipi ve boyut; seçenek, öznitelik ya da kendi CSS'iniz olarak ([Tasarım](docs/tr/bots/03-design.md)).
- **Sayfada istediğiniz yer** — bir köşede ya da siz nereye koyarsanız orada. İzin verirseniz ziyaretçiler düğmeyi ve pencereyi sürükler, pencerenin boyutunu değiştirir ([Nerede durur](docs/tr/bots/03-design.md#nerede-durur)).
- **Logonuz, hareketli olanı da** — düğme, başlık ve her cevap için bir resim, GIF ya da kısa bir film; kendi biçimi, boyutu ve hareketiyle ([Logonuz](docs/tr/bots/03-design.md#logonuz)).
- **Kendi çizdiğiniz sohbet** — `ChatClient` ve React hook'u `useChat()` pencere olmadan yalnızca mantığı, `MarkdownView` ve `MessageText` cevapların yazısını verir ([Kendi çizdiğiniz sohbet](docs/tr/bots/02-web-chat.md#kendi-çizdiğiniz-sohbet)).
- **Sunucunuz için istemci** — her bölüm için tek istemci; listeler, olaylar ve hatalar her yerde aynı çalışır. Botlar için: soru sorun, cevabı bir kerede ya da kelime kelime alın; konuşmaları okuyun, cevaplayın, devredin, kapatın; olanları anında izleyin ([Sunucudan kullanım](docs/tr/02-server.md)).
- **Kendi kopyanız ve ne kadar saklandığı** — konuşmaları tüm mesajlarıyla tek seferde okuyun, silinenleri öğrenin, bir kişiyle ilgili her şeyi silin; botun konuşmaları ne kadar ve hangi veritabanında saklayacağını ayarlayın ([Kendi kopyanız](docs/tr/bots/05-server.md#kendi-kopyanız)).
- **WhatsApp, Slack ve Google Meet** — mesajlar, butonlar, listeler ve şablonlar; bildirimler ve talepler; notları ve aksiyon maddeleriyle toplantılar ([WhatsApp, Slack ve Google Meet](docs/tr/bots/06-channels.md)).
- **Giriş yapmış kişiler** — sitenizde kim giriş yaptıysa sunucunuz ona bir oturum açar ([Giriş yapmış kişiler](docs/tr/bots/02-web-chat.md#giriş-yapmış-kişiler)).
- **İçinden öğrenilecek bütün bir mağaza** — Acme sohbeti, giriş yapmış müşterileri ve bir ekip ekranını çalışırken gösterir; kendi başına ya da kendi botunuzla ([Acme](examples/README.md#acme)).
- **Demo sunucusu** — wizmoni olmadan cevap veren bir sohbet; tasarım yapmak ve kendi testleriniz için ([wizmoni olmadan denemek](docs/tr/01-start.md#wizmoni-olmadan-denemek)). Sunucu kodunuzu karşısında deneyeceğiniz bütün bir uydurma wizmoni de var ([Testlerinizde](docs/tr/02-server.md#testlerinizde)).
- **wizmoni içinde denenmek için** — her sürüm neler yapabildiğini söyler ve kendi simülatörünü getirir. Konsolun **SDK** sayfası onu bölüm bölüm gösterir, ayarlar, denetler ve siteniz ya da sunucunuz için kodunu yazar ([Manifest ve simülatör](docs/tr/04-development.md#manifest-ve-simülatör)).
