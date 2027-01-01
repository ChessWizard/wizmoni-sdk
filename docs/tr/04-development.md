<!-- nav -->
[wizmoni SDK](../../README.tr.md) · [Dokümantasyon](README.md) · [English](../en/04-development.md)
<!-- /nav -->

# SDK'yi geliştirmek

Kodun düzeni, komutlar ve neyin nerede değişeceği.

## Komutlar

```bash
npm ci
npm run dev
```

`npm run dev` galeriyi kaynak koddan http://127.0.0.1:4321 adresinde sunar; bir değişiklikten sonra sayfayı yenileyin. wizmoni gerekmez, galeri demo sunucusuyla konuşur.

| Komut | Ne yapar |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | Her değişiklik için kontroller |
| `npm run build` | `dist` klasörünü yazar |
| `npm run acme -- tr` | İçinde sohbet olan örnek mağazayı Türkçe açar: [Acme](../../examples/README.md#acme) |
| `npm run package:check` | Paketlenmiş paketi boş bir projeye kurar ve oradan `import`, `require`, TypeScript ve bir sayfayla kullanır |
| `npm run size` | Dosyaların boyutunu sınırlarıyla karşılaştırır |
| `npm run check` | Yukarıdakilerin hepsi; CI'ın yaptığı gibi |
| `npm run api:types` | Tipleri `api/openapi.json` dosyasından yazar |
| `npm run api:pull -- ../wizmoni/docs/openapi.json` | API'nin yeni tanımını alır, sonra tipleri yazar |
| `npm run docs:nav` | Bu sayfaların gezinmesini yazar |
| `npm run docs:pictures` | Dokümanın resimlerini ve filmlerini bilgisayarınızdaki Chrome ile üretir |
| `npm run site` | Galeriyi `dist-site` klasörüne derler |

## Kodun düzeni

```
src/
  index.ts  chat.ts  element.ts  react.ts  demo.ts  cdn.ts   içe aktarılabilenler, başka bir şey değil
  manifest.ts  lab.ts                                        wizmoni konsolunun okudukları
  client.ts                                                  new Wizmoni()
  core/                                                      istekler, akışlar, hatalar, üretilen tipler
    lab/                                                     simülatör: sayfaları ve aldığı emirler
  features/
    bots/
      server/                                                soru, konuşmalar, oturumlar, kanallar, olaylar
      chat/                                                  görünümsüz sohbet
      widget/                                                pencere: düzenler, temalar, metinler, görünümler
      react/                                                 bileşen ve hook
      demo/                                                  uydurma sunucu
      faces/                                                 kendi tasarımınıza başlangıç örnekleri
      manifest/                                              bir konsolun gösterip ayarlayabildikleri
      lab/                                                   simülatörün sahneleri ve bir sürümün denetimleri
```

- **Her bölüm bir klasördür.** İlki `bots`. wizmoni'nin yapabildiği diğer şeyler onun yanında, aynı parçaları olan bir klasör, bir sayfaya gerekiyorsa da yeni bir kapı olur: [Yeni bir bölüm](#yeni-bir-bölüm).
- `core` hiçbir özelliği tanımaz. `bots` içinde `widget` ve `react`, `chat`'i kullanır; `widget` ya da `react`'i kimse kullanmaz. `manifest`, `faces` ve `lab` hepsini anlatır ve gösterir; bir sitenin yüklediği hiçbir dosya onları içermez.
- **Bağımlılık yoktur.** Sayfanın yüklediği her şey burada yazılmıştır; bir tane eklemeden önce iki kez düşünün.
- Kodda yorum yoktur, yalnızca başkalarının içe aktardıklarının kısa açıklamaları vardır. Bunlar editörde görünür; SDK'yi kullanan kişi için yazın.

## API

`api/openapi.json`, wizmoni'nin kendi API'si için yazdığı tanımın kopyasıdır. `src/core/api` içindeki tipler ve yol tablosu ondan gelir; uyuşmadıklarında bir test kalır. O iki dosyayı asla elle değiştirmeyin.

## Manifest ve simülatör

wizmoni konsolunda, her sürümün bölüm bölüm denenebildiği, ayarlanabildiği ve hazır kod olarak alınabildiği bir **SDK** sayfası vardır. Bu sayfa SDK hakkında kendi başına hiçbir şey bilmez; her sürüm onun için iki dosya getirir:

- **`dist/manifest.json`** sürümün neler yapabildiğini söyler: bölümlerini ve parçalarını; türü, varsayılanı, İngilizce ve Türkçe metinleriyle her ayar; alanları ve örnekleriyle sunucunun her çağrısı. `src/features/bots/manifest` klasöründen yazılır.
- **`dist/cdn/lab.js`** simülatördür: bir sürümün üzerinde gösterildiği örnek sayfalar, telefonlar ve kanallar; tek bir mesaj kapısından yönetilir. `src/core/lab` ve `src/features/bots/lab` klasörlerinden gelir.

Sohbeti kullanan bir site ikisini de yüklemez. Manifestte yazan, yeni bir wizmoni gerekmeden her konsolda görünür; bir seçeneği ya da çağrıyı atladığında `tests/manifest.test.ts` kalır.

### Konsolda bakmak

Burada derleyin ve bir wizmoni kopyasına aldırın; konsol onu yanında gelen sürüm olarak gösterir:

```bash
npm run build
npm run sdk:pull --prefix ../wizmoni -- ../wizmoni-sdk
```

**SDK → Sürümler** altındaki **Denetle**, manifestin vaat ettiği her şeyi gözünüzün önünde adım adım yapar: tüm temalar, düzenler ve diller, sürükleme, logo, gönderme, akış, dosyalar, kopan bağlantı, klavye, kontrast ve sunucunun her çağrısı. Normal hızda yaklaşık beş dakika sürer; **Sonucu hemen göster** aynısını saniyeler içinde yapar. Sonra yayınlanan son sürümle karşılaştırın: bir sitenin ya da sunucunun takılabileceği yerler işaretlenir.

## Sık değişiklikler

**Bir tema.** Onu `src/features/bots/widget/theme/presets.ts` içindeki `PRESETS`'e, biçimlerini `styles/presets.css` dosyasına ekleyin. Testler, yazısının açıkta ve koyuda okunduğunu kontrol eder. Konsolda da seçilecek bir temanın adı önce wizmoni'de olmalıdır.

**Bir dil.** `src/features/bots/widget/texts/en.ts` dosyasını kopyalayın, çevirin ve `texts/index.ts` içine ekleyin. Eksik olanı TypeScript söyler.

**Sohbetin bir seçeneği.** Onu `look.ts` içindeki `ChatLook`'a ve `settings.ts` içindeki `KINDS`'a ekleyin; o andan sonra kodda, öznitelik olarak ve React prop'u olarak çalışır. Konsollarda ayarlanabilmesi için onu `manifest/options.ts` içinde anlatın. `seen`, ayarın açık sohbette mi yoksa yalnızca sohbet kapalıyken mi göründüğünü söyler; biri onu değiştirdiğinde simülatör o hâle geçer.

**Sunucunun bir çağrısı.** Onu `src/features/bots/server` içine yazın, demoya `demo/desk.ts` içinde öğretin ve alanları ile örneklerini `manifest/calls.ts` içinde anlatın.

## Yeni bir bölüm

SDK bölümlerle büyümek için kurulmuştur. Örneğin panoları gösteren bir bölüm şöyle eklenir ve bugün var olan hiçbir şey bunun için değişmez:

1. **Klasörü.** `src/features/dashboards` içinde `server`, `widget` ve `react` parçalarından gerekenleri oluşturun. `core`'u kullanabilir, başka bir bölümü asla.
2. **İstemcideki yeri.** `src/client.ts` içinde ona bir ad verin, örneğin `wizmoni.dashboard(id)`. `core` içindeki istekler, yeniden denemeler, listeler, hatalar ve olaylar hazırdır. Sayfalar için bir parçası varsa `src/dashboards.ts` gibi kendi kapısı olur; böylece kimse kullanmadığını yüklemez.
3. **Kendini anlatması.** `bots` içindeki gibi, `src/manifest.ts` içinde belirtilen bir `manifest`: bir ad, bir cümle, bir simge, parça grupları, Claude'a anlatılacak örnekler ve kılavuzunun sayfası. `id`, konsoldaki adresi olur: `/sdk/dashboards`; `versions` adı doludur. `subject`, wizmoni'deki neyle ilgili olduğunu söyler: bir bot, bir proje ya da hiçbiri.
4. **Nasıl denendiği.** Sahneleri ve denetimleriyle, `src/lab.ts` içinde belirtilen bir `lab` ve demo sunucusunda çağrıları.
5. **Kılavuzu.** `docs/en` ve `docs/tr` içinde bir `dashboards` klasörü ve `scripts/docs-nav.mjs` içinde bir grup. Ön sayfadaki bölümler tablosuna da bir satır.

Konsol bölümü diğerlerinin yanında gösterir: bir sekme, parçalarıyla bir sayfa, her parça için bir stüdyo ve her teknoloji için kod. wizmoni'nin kendisinde yalnızca yeni bir `subject` türü için değişiklik gerekir; biri orada seçim yapabilsin diye.

## Sürüm çıkarmak

1. `package.json` ve `package-lock.json` içindeki sürümü değiştirin; yenilikleri `CHANGELOG.md` ve `CHANGELOG.tr.md` dosyalarının başına yazın.
2. Birleştirin, sonra aynı sürümle bir etiket gönderin, örneğin `v0.1.0`.

Sürüm akışı tüm kontrolleri çalıştırır, npm'e yayınlar ve script dosyasıyla özetini taşıyan GitHub sürümünü yazar. Yarıda bir şey ters giderse yeniden çalıştırın; npm'de zaten olana dokunmaz.

Kararlı bir sürüm çıkana kadar `npm install @wizmoni/sdk` en yeni betayı getirir. Ondan sonra `0.2.0-beta.1` gibi bir sürüm kendi adıyla bekler: `npm install @wizmoni/sdk@beta`.

### İlk sürümden önce

npm, bir iş akışının yalnızca zaten tanıdığı paketleri yayınlamasına izin verir; bu yüzden ilk sürüm oraya elle gider:

1. [npmjs.com](https://www.npmjs.com/org/create) üzerinde `wizmoni` organizasyonunu oluşturun ve iki adımlı doğrulamayı açın.
2. Bu klasörde `npm login`, ardından `npm publish --tag latest` çalıştırın. Bir şey gönderilmeden önce tüm kontroller çalışır. Sonra bu sürümün etiketini gönderin: iş akışı npm'de olduğunu görür ve yalnızca GitHub sürümünü yazar.
3. Paketin ayarlarında bir **Trusted publisher** ekleyin: GitHub Actions, depo `ChessWizard/wizmoni-sdk`, iş akışı `release.yml`, `npm publish` izni açık. İki gün içinde kullanılması gerekir; bu yüzden bunu bir sonraki sürümden kısa süre önce yapın.
4. **Publishing access** altında iki adımlı doğrulamayı zorunlu kılıp token'ları kapatan seçeneği seçin.

Bundan sonra kimsede npm için bir parola bulunmaz ve her sürüm hangi commit'ten, hangi çalıştırmayla üretildiğini söyler.

### Galeri web'de

`main` üzerindeki her değişiklik galeriyi GitHub Pages'e, [chesswizard.github.io/wizmoni-sdk](https://chesswizard.github.io/wizmoni-sdk/) adresine yayınlayabilir. GitHub'daki ve npm'deki ön sayfa oraya götürür. Deponun ayarlarında **Pages** altında kaynak olarak **GitHub Actions**'ı seçin ve **Secrets and variables → Actions** altına `GALLERY` adında, değeri `true` olan bir değişken ekleyin.

<!-- foot -->
← Önceki: [WhatsApp, Slack ve Google Meet](bots/06-channels.md) · [Dokümantasyon](README.md)
<!-- /foot -->
