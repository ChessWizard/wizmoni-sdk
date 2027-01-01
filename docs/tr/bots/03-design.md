<!-- nav -->
[wizmoni SDK](../../../README.tr.md) · [Dokümantasyon](../README.md) · [English](../../en/bots/03-design.md)
<!-- /nav -->

# Tasarım

Altı düzen, on iki tema, logonuz ve tek bir ana renk çoğu siteye yeter. Daha fazlasını isterseniz her renk, yazı tipi ve boyut ayrı ayrı ayarlanır; son söz de her zaman sizin CSS'inizindir.

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/chat-tr-dark.gif"><img alt="Bir mağaza sayfasında sohbet: bir soru cevaplanıyor, sonra tema, renk ve düzen değişiyor" src="../../assets/chat-tr.gif"></picture>

## Hangisi geçerli olur

Görünüm bu sırayla oluşur. Sonraki, öncekinin önüne geçer; yalnızca adını yazdığınız şey değişir:

1. konsolda **Kanallar → Web sohbeti** altında seçilenler;
2. kodunuzdaki seçenekler ya da HTML'inizdeki öznitelikler;
3. sayfanızın CSS'indeki `--wz-…` değişkenleri;
4. kendi CSS'iniz: `css`, `stylesheet` ya da `::part()`.

Böylece pazarlama ekibi temayı konsoldan değiştirebilir, kodunuz da olduğu gibi kalması gereken iki şeyi korur.

## Düzenler

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/layouts-tr-dark.jpg"><img alt="Sohbetin altı düzeni: bubble, popup, sidebar, bar, inline ve page" src="../../assets/layouts-tr.jpg"></picture>

| `layout` | Nedir |
|---|---|
| `bubble` | Köşede, yanında bir pencere açan düğme |
| `popup` | Ortada bir pencere; arkasındaki sayfa kararır |
| `sidebar` | Sayfanın tüm kenarı boyunca |
| `bar` | Sayfanın kenarında soru sorulan bir satır; Ctrl K ya da ⌘ K ile de açılır |
| `inline` | Sayfanızın içinde, koyduğunuz yerde |
| `page` | Başlı başına bir sayfa; önceki konuşmalar yanında |

Telefonda açılan her şey ekranı kaplar.

`inline` ve `page` bir yer ister. `createChat`'e `target` verin ya da etiketi sohbetin duracağı yere koyun:

```ts
createChat({ apiUrl, bot, publishableKey, layout: 'inline', target: '#help' });
```

## Nerede durur

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/place-tr-dark.gif"><img alt="Logo bir lamba olur, düğme sağ kenarın ortasına gider, sola sürüklenir; açık pencere taşınır ve büyütülür" src="../../assets/place-tr.gif"></picture>

Bir köşede ya da başka her yerde; izin verirseniz ziyaretçiler de onu taşıyabilir:

```ts
createChat({ apiUrl, bot, publishableKey, position: '100% 55%', draggable: true, snap: 'side' });
```

| Seçenek | Ne yapar |
|---|---|
| `corner` | `bottom-right`, `bottom-left`, `top-right` ya da `top-left` |
| `position` | Köşe yerine kendine ait bir yer: sayfanın solundan ve üstünden. Pencerenin payı olduğu için her ekrana uyar |
| `draggable` | İnsanlar onu sayfada istedikleri yere sürükler; fareyle, parmakla ya da Alt ve yön tuşlarıyla |
| `dragPart` | Neyi sürükleyebilecekleri: ikisini birden (`both`), yalnızca düğmeyi (`button`) ya da başlığından tutarak yalnızca pencereyi (`window`) |
| `snap` | Bırakılınca düğme nereye gider: `none` orada kalır, `side` sol ya da sağ kenara, `edge` dört kenarın en yakınına, `corner` en yakın köşeye |
| `rememberPlace` | Seçtikleri yer ne kadar geçerli olur: hep (`always`), bu sekmede (`tab`) ya da yalnızca bu sayfada (`never`) |
| `resizable` | İnsanlar pencerenin boyutunu boştaki köşesinden çekerek değiştirebilir |

- Kişinin seçtiği yer, sizin yazdığınızın önüne geçer. Sohbetin menüsündeki **Eski yerine koy** bunu geri alır; başlığa çift tıklamak yalnızca pencereyi yerine döndürür.
- Telefonda açık sohbet ekranı kapladığı için orada yalnızca düğme taşınır.
- Kodunuzdan `chat.moveTo('20% 40%')` düğmeyi, `chat.moveTo('50% 10%', 'window')` pencereyi taşır; `null` onları yerine döndürür. İnsanların nereye koyduğunu [`move`](02-web-chat.md#sohbette-olanlar) olayı söyler.

## Logonuz

Her temanın kendi tarzında bir yüzü vardır ve sohbete katılır: imleci izler, göz kırpar, biri yazarken harflere bakar, cevaptan önce düşünür, iyi bir puana sevinir. Onun yerine logonuz geçebilir, hareketli olanı da:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  avatarUrl: 'https://magaza.ornek.com/lamba.gif',
  avatarShape: 'free',
  launcher: 'avatar',
  launcherMotion: 'float',
  theme: { launcherSize: '72px' },
});
```

| Seçenek | Ne yapar |
|---|---|
| `avatarUrl` | Düğmede, başlıkta ve her cevabın yanında görünen logo: PNG, JPG, WebP, AVIF ya da SVG; GIF ya da başka bir hareketli resim; MP4 ya da WebM olarak kısa bir film |
| `avatarBusyUrl` | Bot düşünürken ve yazarken başka biri |
| `avatarShape` | `theme`, `circle`, `rounded`, `square` ya da çevresinde düğme olmadan yalnızca resim için `free` |
| `avatarFit` | `cover` biçimi doldurur, `contain` resmin tamamını gösterir |
| `launcher` | Sohbeti ne açar: `face`, `icon`, logo için `avatar`, `launcherLabel` metniyle `pill` ya da kendi düğmeniz için `none`. Yazılmazsa tema belirler |
| `launcherUrl` | Yalnızca düğme için ayrı bir resim |
| `launcherMotion` | `none`, `float`, `pulse`, `bounce` ya da `wiggle` |

- Düğmenin boyutu, [temanın](#temanın-tek-tek-parçaları) bir parçası olan `launcherSize` ile ayarlanır.
- Cihazında daha az hareket isteyen kişi, GIF'i ya da filmi durgun görür.
- Dosyayı 1 MB'ın altında tutmaya çalışın: ziyaretçi, düğmeyi görmeden önce onu indirir.
- Konsolda yüklenen bir resim wizmoni'nizin adresinden gelir. Sıkı bir politikanız varsa ona [izin verin](../03-security.md#content-security-policy).

## Neler görünür

| Seçenek | Ne yapar |
|---|---|
| `hide` | Parçaları çıkarır: `header`, `face`, `menu`, `size`, `close`, `time`, `copy` ve `badge`. Öznitelikte aralarına `\|` koyun |
| `opening` | Pencere nasıl gelir: `grow`, `slide`, `fade` ya da `none` |
| `backgroundUrl` | Mesajların arkasında bir resim; okunur kalsınlar diye temanın rengiyle hafifçe örtülür |

Telefonda başlık ve sohbeti kapatan düğme her zaman kalır.

## Temalar

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/themes-tr-dark.jpg"><img alt="On iki tema: Aurora, Classic, Minimal, Midnight, Paper, Glass, Candy, Forest, Sunset, Terminal, Brutal ve Contrast" src="../../assets/themes-tr.jpg"></picture>

```ts
createChat({ apiUrl, bot, publishableKey, preset: 'paper', mode: 'auto', accent: '#0f766e' });
```

- **`preset`** şunlardan biridir: `aurora`, `classic`, `minimal`, `midnight`, `paper`, `glass`, `candy`, `forest`, `sunset`, `terminal`, `brutal` ve `contrast`. Her birinin açık ve koyu halde kendi biçimleri, yüzü ve açılışı vardır.
- **`mode`** `auto`, `light` ya da `dark` olur. `auto` sayfanıza bakar: açık sayfada açık, koyu sayfada koyu; sayfa değişirse o da değişir.
- **`accent`** ana renginizdir; CSS'in bildiği her biçimde, `var(--brand)` da olur. Gerisini sohbet hesaplar ve üstündeki yazıyı okunur tutar. Açıkta ve koyuda ayrı renk için `light-dark(#0f766e, #5eead4)` yazın; tarayıcılar bunu 2024'ten beri tanır.

[Galeri](../../../examples/README.md#the-gallery) hepsini her seçenekle gösterir ve kodu sizin için yazar.

## Temanın tek tek parçaları

`theme` her seferinde tek bir şeyi değiştirir:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  preset: 'minimal',
  theme: { font: 'Inter, sans-serif', radius: '8px', userBubble: '#1f2937', width: '440px' },
});
```

Aynısı öznitelik olarak, başında `theme-` ve küçük harflerle:

```html
<wizmoni-chat preset="minimal" theme-font="Inter, sans-serif" theme-user-bubble="#1f2937"></wizmoni-chat>
```

| Renkler | |
|---|---|
| `accent`, `accentText` | Düğmeler ve işaretler, bir de üstlerinde duranlar |
| `background`, `canvas` | Sohbetin zemini. `background` düz bir renktir, diğerleri ondan karıştırılır; `canvas` geçişli bir renk ya da resim olabilir |
| `text`, `muted`, `border`, `surface`, `raised` | Yazı, daha sessiz yazı, çizgiler, alanlar ve sohbetin üstünde duranlar |
| `header`, `headerText`, `headerEye` | Pencerenin üstü ve oradaki yüzün gözleri |
| `launcher`, `launcherText`, `eye` | Düğme, üstünde duranlar ve yüzünün gözleri |
| `botBubble`, `botText`, `userBubble`, `userText`, `teamBubble`, `teamText` | Botun, kişinin ve ekibinizin mesajları |
| `link`, `code`, `codeText`, `positive`, `danger`, `focus`, `backdrop` | Diğerleri |

| Yazı | |
|---|---|
| `font`, `fontHeading`, `fontMono` | Yazı tipleri. Onları her zamanki gibi sayfanızda yükleyin |
| `fontSize`, `lineHeight`, `headingWeight`, `letterSpacing` | Ne kadar büyük, ferah ve kalın |

| Biçim ve hareket | Yazılmazsa |
|---|---|
| `radius`, `radiusBubble`, `radiusControl`, `radiusLauncher`, `radiusEye` | Temaya göre; 20px civarı |
| `borderWidth` | 1px |
| `width`, `height`, `widthLarge`, `heightLarge` | 404 × 680px; büyütme düğmesinden sonra 680px ve tüm yükseklik |
| `launcherSize`, `offset`, `gap` | 60px, kenardan 20px, öğeler arasında 16px |
| `shadow`, `launcherShadow`, `blur`, `pattern` | Temaya göre |
| `speed`, `ease` | 1; `0` hareketi kapatır, `2` iki kat yavaşlatır |
| `layer` | z-index, 2147483000 |

Cihazında daha az hareket isteyen kişi, `speed` ne derse desin hareket görmez.

## Sayfanızın CSS'inden

Her parça aynı zamanda bir değişkendir: küçük harflerle ve başında `--wz-` ile. Seçeneklerin önüne geçerler; böylece tasarım kendi CSS dosyanızda kalır:

```css
wizmoni-chat {
  --wz-accent: var(--brand);
  --wz-radius: 6px;
  --wz-font: inherit;
}

@media (min-width: 1200px) {
  wizmoni-chat {
    --wz-width: 460px;
  }
}
```

## Kendi CSS'iniz

Bir temanın bilmediği her şey için sohbetin içine CSS yazın. Parçaların, sürümden sürüme aynı kalan adları vardır:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  css: `
    [part~="header"] { background: url("/pattern.svg"), var(--accent); }
    [part~="bot-message"] { border-left: 3px solid var(--accent); }
    [part~="send"]:hover { rotate: 45deg; }
  `,
});
```

`stylesheet: '/chat.css'` aynısını bir dosyadan yükler. Sayfanızın CSS'inden ise `::part()` kullanın:

```css
wizmoni-chat::part(title) {
  text-transform: uppercase;
}
```

| Nerede | Parçalar |
|---|---|
| Çevresinde | `root`, `dock`, `launcher`, `badge`, `teaser`, `teaser-text`, `backdrop`, `selection` |
| Pencere | `panel`, `paint`, `header`, `face`, `title`, `subtitle`, `menu-button`, `size-button`, `close-button`, `menu` |
| Başlangıç | `hero`, `greeting`, `starters`, `starter` |
| Konuşma | `thread`, `messages`, `row`, `message`, `author`, `actions`, `files`, `code`, `activity`, `event`, `time`, `problem`, `earlier`, `newest` |
| Bir mesaj | `message` ile birlikte `user-message`, `bot-message` ya da `team-message` |
| Yazma | `composer`, `input`, `attach`, `send`, `notice`, `privacy` |
| Diğer görünümler | `history`, `conversation`, `new-conversation`, `gate`, `sign-in` |

## Kendi parçalarınız

Kendi öğelerinizi `slot` özniteliğiyle sohbetin içine koyun:

```html
<wizmoni-chat api-url="https://wizmoni.ornek.com" bot="BOT_ID" publishable-key="wzpk_ANAHTAR">
  <img slot="launcher" src="/maskot.svg" alt="" width="60" />
  <p slot="empty"><strong>Acme</strong>'ye hoş geldiniz. Ne arıyorsunuz?</p>
  <small slot="footer">Cevaplar yanlış olabilir. <a href="/yardim">Yardım merkezi</a></small>
</wizmoni-chat>
```

| `slot` | Ne yapar |
|---|---|
| `launcher` | Sohbeti açan düğmenin yerini alır |
| `header` | Başlıktaki yüzün ve adın yerini alır |
| `empty` | Boş sohbetteki karşılamanın yerini alır |
| `footer` | Yazma yerinin altına bir satır ekler |

Bunlar sayfanızın öğeleridir; nasıl göründüklerine kendi CSS'iniz karar verir. Tarayıcı etiketi tanıyana kadar onları sayfada durdukları yerde gösterir. O ana kadar gizleyin; React bileşeni bunu kendisi yapar:

```css
wizmoni-chat:not(:defined) {
  display: none;
}
```

Tek tek mesajları `renderMessage` ile kendiniz çizin. Bir öğe döndürün, her zamanki görünüm için de null:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  renderMessage: (message) => {
    if (message.role !== 'agent') return null;
    const card = document.createElement('article');
    card.className = 'from-the-team';
    card.textContent = `${message.author}: ${message.text}`;
    return card;
  },
});
```

Öğe sayfanızın içinde durur, yani kendi CSS'iniz ona ulaşır. Bu pencereden hiçbir şey istemeyen bir sohbet için [`ChatClient`](02-web-chat.md#kendi-çizdiğiniz-sohbet) vardır.

## Hiçbir şey yapmadan gelenler

- **Telefonlar:** pencere ekranı kaplar ve klavyenin üstünde kalır.
- **Klavye ve ekran okuyucular:** her şeye ulaşılır, her şey duyurulur; Escape kapatır.
- **Sağdan sola:** Arapça tüm pencereyi çevirir.
- **Sayfanız olduğu gibi kalır:** sohbetin stilleri sayfanıza, sayfanızınkiler sohbete hiç dokunmaz.

<!-- foot -->
← Önceki: [Sitede sohbet](02-web-chat.md) · [Dokümantasyon](../README.md) · Sonraki: [React ve diğerleri](04-react.md) →
<!-- /foot -->
