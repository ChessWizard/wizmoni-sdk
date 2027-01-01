import type { Choice, Group, Option, Words } from '../../../core/manifest';
import { say } from '../../../core/manifest';

const pick = (value: string, en: string, tr: string, hint?: Words): Choice => ({ value, label: say(en, tr), ...(hint ? { hint } : {}) });

const CORNERED = ['bubble', 'popup', 'sidebar'];
const FREE = [...CORNERED, 'bar'];
const MOVABLE = { option: 'draggable', is: ['true'] };
const PICTURES = say('PNG, JPG, WebP, AVIF or SVG, a GIF or another animated picture, or a short film as MP4 or WebM.', 'PNG, JPG, WebP, AVIF ya da SVG; GIF ya da başka bir hareketli resim; MP4 ya da WebM olarak kısa bir film.');

export const LAYOUT_CHOICES: Choice[] = [
  pick('bubble', 'Window in a corner', 'Köşede pencere', say('A button in a corner opens a window beside it.', 'Köşedeki düğme, yanında bir pencere açar.')),
  pick('popup', 'Window in the middle', 'Ortada pencere', say('Opens in the middle and dims the page behind it.', 'Ortada açılır, arkadaki sayfayı karartır.')),
  pick('sidebar', 'Along the side', 'Kenarda panel', say('Takes the whole side of the page.', 'Sayfanın bir kenarını boydan boya kaplar.')),
  pick('bar', 'Line to ask from', 'Soru çubuğu', say('A line at the edge of the page. Ctrl K or ⌘ K opens it too.', 'Sayfanın kenarında bir satır. Ctrl K ya da ⌘ K ile de açılır.')),
  pick('inline', 'Inside the page', 'Sayfanın içinde', say('Stands where you put it, for example on a help page.', 'Koyduğunuz yerde durur; örneğin yardım sayfasında.')),
  pick('page', 'A page of its own', 'Kendi sayfası', say('Fills the page, with earlier conversations beside it.', 'Sayfayı doldurur, önceki konuşmalar yanında durur.')),
];

export const GROUPS: Group[] = [
  { id: 'place', name: say('Place', 'Yerleşim') },
  { id: 'logo', name: say('Logo and button', 'Logo ve düğme') },
  { id: 'look', name: say('Look', 'Görünüm') },
  { id: 'words', name: say('Words', 'Yazılar') },
  { id: 'shown', name: say('Where and when it shows', 'Nerede ve ne zaman görünür') },
  { id: 'behaviour', name: say('Behaviour', 'Davranış') },
  { id: 'people', name: say('People', 'Kişiler') },
  { id: 'code', name: say('Your own CSS and code', 'Kendi CSS ve kodunuz') },
];

export const CONNECTION: Option[] = [
  { name: 'apiUrl', kind: 'url', group: 'connection', attribute: 'api-url', label: say('Address of the API', 'API adresi') },
  { name: 'bot', kind: 'text', group: 'connection', attribute: 'bot', label: say('Id of the bot', 'Botun kimliği') },
  { name: 'publishableKey', kind: 'text', group: 'connection', attribute: 'publishable-key', label: say('Publishable key', 'Yayınlanabilir anahtar') },
];

export const OPTIONS: Option[] = [
  { name: 'layout', kind: 'choice', group: 'place', attribute: 'layout', kept: true, fallback: 'bubble', label: say('Layout', 'Yerleşim'), choices: LAYOUT_CHOICES },
  {
    name: 'corner', kind: 'choice', group: 'place', attribute: 'corner', kept: true, fallback: 'bottom-right', label: say('Corner', 'Köşe'), when: { option: 'layout', is: CORNERED },
    choices: [pick('bottom-right', 'Bottom right', 'Sağ alt'), pick('bottom-left', 'Bottom left', 'Sol alt'), pick('top-right', 'Top right', 'Sağ üst'), pick('top-left', 'Top left', 'Sol üst')],
  },
  { name: 'position', kind: 'place', group: 'place', attribute: 'position', kept: true, label: say('A place of its own', 'Kendine ait bir yer'), sample: '96% 45%', hint: say('Instead of a corner: from the left and from the top of the page. It fits every window, because it is a share of it.', 'Köşe yerine: sayfanın solundan ve üstünden. Pencerenin payı olarak yazıldığı için her ekrana uyar.'), when: { option: 'layout', is: FREE } },
  { name: 'draggable', kind: 'flag', group: 'place', attribute: 'data-draggable', kept: true, fallback: false, label: say('Visitors can drag it anywhere', 'Ziyaretçi istediği yere sürükleyebilsin'), hint: say('With the mouse, a finger, or Alt and the arrow keys. It stays where they leave it.', 'Fareyle, parmakla ya da Alt ve ok tuşlarıyla. Bıraktıkları yerde kalır.'), when: { option: 'layout', is: FREE } },
  {
    name: 'dragPart', kind: 'choice', group: 'place', attribute: 'drag-part', kept: true, fallback: 'both', label: say('What they can drag', 'Neyi sürükleyebilsin'), when: MOVABLE,
    choices: [pick('both', 'Button and window', 'Düğme ve pencere'), pick('button', 'Only the button', 'Yalnızca düğme'), pick('window', 'Only the window', 'Yalnızca pencere')],
  },
  {
    name: 'snap', kind: 'choice', group: 'place', attribute: 'snap', kept: true, fallback: 'none', label: say('Where the button goes when let go', 'Bırakınca düğmenin gideceği yer'), when: MOVABLE,
    choices: [pick('none', 'It stays there', 'Orada kalır'), pick('side', 'Left or right side', 'Sol ya da sağ kenar'), pick('edge', 'The nearest side', 'En yakın kenar'), pick('corner', 'The nearest corner', 'En yakın köşe')],
  },
  {
    name: 'rememberPlace', kind: 'choice', group: 'place', attribute: 'remember-place', kept: true, fallback: 'always', label: say('How long that place counts', 'Seçtiği yer ne kadar geçerli olsun'), when: MOVABLE,
    choices: [pick('always', 'On every visit', 'Her ziyarette'), pick('tab', 'In this tab', 'Bu sekmede'), pick('never', 'Until the next page', 'Sayfa değişene dek')],
  },
  { name: 'resizable', kind: 'flag', group: 'place', attribute: 'resizable', kept: true, fallback: false, label: say('Visitors can change the size of the window', 'Ziyaretçi pencerenin boyutunu değiştirebilsin'), hint: say('By pulling its free corner. Not on phones, where it fills the screen.', 'Boştaki köşesinden çekerek. Telefonda olmaz; orada ekranı kaplar.'), when: { option: 'layout', is: FREE } },

  { name: 'avatarUrl', kind: 'picture', group: 'logo', attribute: 'avatar-url', kept: true, label: say('Your logo', 'Logonuz'), hint: say(`Takes the place of the face, on the button and in the window. ${PICTURES.en}`, `Düğmede ve pencerede yüzün yerine geçer. ${PICTURES.tr}`) },
  { name: 'avatarBusyUrl', kind: 'picture', group: 'logo', attribute: 'avatar-busy-url', kept: true, seen: 'open', label: say('Logo while it answers', 'Cevap verirkenki logo'), hint: say('For example a moving one while the bot thinks and writes.', 'Örneğin bot düşünürken ve yazarken hareketli olanı.') },
  {
    name: 'avatarShape', kind: 'choice', group: 'logo', attribute: 'avatar-shape', kept: true, fallback: 'theme', label: say('Its shape', 'Biçimi'),
    choices: [pick('theme', 'As the theme', 'Temadaki gibi'), pick('circle', 'Round', 'Yuvarlak'), pick('rounded', 'Rounded', 'Köşesi yumuşak'), pick('square', 'Square', 'Kare'), pick('free', 'Only the picture', 'Yalnızca resim', say('No button around it, so a figure or a mascot stands free on the page.', 'Çevresinde düğme olmaz; bir figür ya da maskot sayfada tek başına durur.'))],
  },
  { name: 'avatarFit', kind: 'choice', group: 'logo', attribute: 'avatar-fit', kept: true, fallback: 'cover', label: say('How it fits', 'Nasıl sığsın'), choices: [pick('cover', 'Fills the shape', 'Biçimi doldursun'), pick('contain', 'Shown whole', 'Tamamı görünsün')] },
  {
    name: 'launcher', kind: 'choice', group: 'logo', attribute: 'launcher', kept: true, seen: 'closed', label: say('What opens the chat', 'Sohbeti açan düğme'), when: { option: 'layout', is: CORNERED },
    hint: say('Left out, the theme decides.', 'Boş bırakırsanız tema belirler.'),
    choices: [
      pick('face', 'A living face', 'Canlı yüz', say('Follows the pointer and shows what the bot is doing. With a logo, your logo.', 'İmleci izler, botun ne yaptığını gösterir. Logo yüklediyseniz logonuz görünür.')),
      pick('icon', 'Icon', 'Simge'),
      pick('avatar', 'Your logo', 'Logonuz', say('Shows the picture of “Your logo”.', '“Logonuz” alanındaki görseli gösterir.')),
      pick('pill', 'Button with words', 'Yazılı düğme'),
      pick('none', 'Nothing', 'Hiçbiri', say('You open it with a button of your own.', 'Kendi düğmenizle açarsınız.')),
    ],
  },
  { name: 'launcherLabel', kind: 'text', group: 'logo', attribute: 'launcher-label', kept: true, seen: 'closed', label: say('Words on the button', 'Düğmenin yazısı'), sample: 'Ask us', sampleIn: { tr: 'Bize sorun' }, when: { option: 'launcher', is: ['pill'] } },
  { name: 'launcherUrl', kind: 'picture', group: 'logo', attribute: 'launcher-url', kept: true, seen: 'closed', label: say('Another picture for the button', 'Düğme için ayrı resim'), hint: say('Left out, the button shows your logo.', 'Boş bırakırsanız düğmede logonuz görünür.'), when: { option: 'launcher', is: ['face', 'avatar', 'pill'] } },
  {
    name: 'launcherMotion', kind: 'choice', group: 'logo', attribute: 'launcher-motion', kept: true, seen: 'closed', fallback: 'none', label: say('Movement of the button', 'Düğmenin hareketi'), when: { option: 'launcher', is: ['face', 'icon', 'avatar', 'pill'] },
    choices: [pick('none', 'Still', 'Durgun'), pick('float', 'Floats', 'Süzülür'), pick('pulse', 'Sends out rings', 'Halka yayar'), pick('bounce', 'Hops', 'Zıplar'), pick('wiggle', 'Wiggles', 'Sallanır')],
  },

  { name: 'preset', kind: 'choice', group: 'look', attribute: 'preset', seen: 'open', kept: true, fallback: 'aurora', label: say('Theme', 'Tema') },
  { name: 'accent', kind: 'color', group: 'look', attribute: 'accent', kept: true, label: say('Main color', 'Ana renk'), hint: say('Text on it stays readable, whichever color you take.', 'Hangi rengi seçerseniz seçin, üstündeki yazı okunur kalır.') },
  {
    name: 'mode', kind: 'choice', group: 'look', attribute: 'mode', seen: 'open', kept: true, fallback: 'auto', label: say('Light or dark', 'Açık ya da koyu'),
    choices: [pick('auto', 'Like the page', 'Sayfaya uysun'), pick('light', 'Light', 'Açık'), pick('dark', 'Dark', 'Koyu')],
  },
  { name: 'backgroundUrl', kind: 'picture', group: 'look', attribute: 'background-url', kept: true, seen: 'open', label: say('Picture behind the messages', 'Mesajların arkasındaki resim'), hint: say('It is veiled in the color of the theme, so messages stay readable.', 'Temanın rengiyle hafifçe örtülür; mesajlar okunur kalır.') },
  {
    name: 'opening', kind: 'choice', group: 'look', attribute: 'opening', kept: true, seen: 'open', fallback: 'grow', label: say('How the window appears', 'Pencerenin açılışı'), when: { option: 'layout', is: FREE },
    choices: [pick('grow', 'Grows', 'Büyür'), pick('slide', 'Slides in', 'Kayarak gelir'), pick('fade', 'Fades in', 'Belirir'), pick('none', 'At once', 'Hemen')],
  },
  {
    name: 'hide', kind: 'choices', group: 'look', attribute: 'hide', kept: true, seen: 'open', label: say('Do not show', 'Gösterilmesin'), hint: say('On phones the header and the button that closes the chat always stay.', 'Telefonda başlık ve kapatma düğmesi her zaman kalır.'),
    choices: [
      pick('header', 'Header', 'Başlık'), pick('face', 'Logo in the window', 'Penceredeki logo'), pick('menu', 'Menu', 'Menü'), pick('size', 'Button for a larger window', 'Büyütme düğmesi'),
      pick('close', 'Button that closes it', 'Kapatma düğmesi'), pick('time', 'Times', 'Saatler'), pick('copy', 'Button that copies an answer', 'Cevabı kopyalama düğmesi'), pick('badge', 'Number of new messages', 'Yeni mesaj sayısı'),
    ],
  },

  { name: 'title', kind: 'text', group: 'words', attribute: 'data-title', seen: 'open', kept: true, label: say('Title', 'Başlık'), hint: say('Left out: the name of the bot.', 'Boş bırakırsanız botun adı yazar.') },
  { name: 'subtitle', kind: 'text', group: 'words', attribute: 'subtitle', seen: 'open', kept: true, label: say('Line under the title', 'Başlığın altındaki satır') },
  { name: 'starters', kind: 'list', group: 'words', attribute: 'starters', seen: 'open', kept: true, label: say('Questions to start with', 'Başlangıç soruları'), hint: say('One on each line. Left out: the ones from the console.', 'Her satıra bir soru. Boş bırakırsanız paneldekiler gelir.') },
  { name: 'teaser', kind: 'teaser', group: 'words', attribute: 'teaser', seen: 'closed', kept: true, label: say('Invitation beside the closed chat', 'Kapalıyken yanında çıkan davet'), when: { option: 'layout', is: CORNERED } },
  { name: 'teaserAfterMs', kind: 'number', group: 'words', attribute: 'teaser-after-ms', seen: 'closed', fallback: 4000, unit: 'ms', label: say('When the invitation appears', 'Davetin çıkacağı an'), when: { option: 'layout', is: CORNERED } },
  { name: 'locale', kind: 'text', group: 'words', attribute: 'locale', label: say('Language', 'Dil'), sample: 'en', hint: say('Such as en or tr. Left out: the language of the page, then the bot’s.', 'en ya da tr gibi. Boş bırakırsanız önce sayfanın, sonra botun dili kullanılır.') },
  { name: 'privacyUrl', kind: 'url', group: 'words', attribute: 'privacy-url', seen: 'open', kept: true, label: say('Privacy page', 'Gizlilik sayfası') },

  { name: 'open', kind: 'flag', group: 'shown', attribute: 'open', fallback: false, label: say('Open from the start', 'Sayfa açılınca açık gelsin'), hint: say('Not on phones, where it would cover the page.', 'Telefonda açılmaz; sayfayı kapatırdı.') },
  { name: 'openAfterMs', kind: 'number', group: 'shown', attribute: 'open-after-ms', kept: true, fallback: 0, unit: 'ms', label: say('Opens by itself after', 'Kendiliğinden açılma süresi'), hint: say('Once in a tab, never on phones, and not when somebody had it open already. 0 for not at all.', 'Sekme başına bir kez; telefonda hiç, daha önce açmış kişide de olmaz. 0 ise kendiliğinden açılmaz.'), when: { option: 'layout', is: FREE } },
  {
    name: 'devices', kind: 'choice', group: 'shown', attribute: 'devices', kept: true, fallback: 'all', label: say('Devices', 'Cihazlar'),
    choices: [pick('all', 'All of them', 'Hepsi'), pick('desktop', 'Not on phones', 'Telefon dışında'), pick('phone', 'Only on phones', 'Yalnızca telefon')],
  },
  { name: 'pages', kind: 'list', group: 'shown', attribute: 'pages', kept: true, label: say('Pages', 'Sayfalar'), sample: '/help/*', hint: say('One on each line. /help/* is /help and everything below it; with ! in front, every page but this one. Left out: all pages.', 'Her satıra bir sayfa. /help/*, /help ve altındaki her şeydir; başına ! koyarsanız o sayfa dışında hepsi. Boş bırakırsanız bütün sayfalar.') },

  { name: 'shortcut', kind: 'flag', group: 'behaviour', attribute: 'shortcut', label: say('Open with Ctrl K or ⌘ K', 'Ctrl K ya da ⌘ K ile açılsın'), hint: say('Always on for the line to ask from.', 'Soru çubuğunda hep açıktır.') },
  { name: 'selection', kind: 'flag', group: 'behaviour', attribute: 'selection', fallback: false, label: say('Ask about selected text', 'Seçilen metin sorulabilsin'), hint: say('A small button appears beside text people select on your page.', 'Sayfanızda seçilen metnin yanında küçük bir düğme çıkar.') },
  { name: 'sound', kind: 'flag', group: 'behaviour', attribute: 'sound', fallback: false, label: say('Soft tone for an answer nobody is looking at', 'Bakılmıyorken gelen cevapta hafif ses') },
  { name: 'remember', kind: 'flag', group: 'behaviour', attribute: 'remember', fallback: true, label: say('Remember visitors in their browser', 'Ziyaretçi tarayıcısında hatırlansın'), hint: say('Off, a new page is a new visitor.', 'Kapalıyken her sayfa yeni bir ziyaretçidir.') },
  { name: 'resumeHours', kind: 'number', group: 'behaviour', attribute: 'resume-hours', fallback: 24, unit: 'hours', label: say('Go on with the last conversation for', 'Son konuşmayı sürdürme süresi'), hint: say('0 always starts a new one.', '0 her seferinde yeni konuşma başlatır.') },
  { name: 'page', kind: 'flag', group: 'behaviour', attribute: 'page', fallback: true, label: say('Tell the bot which page they are on', 'Bot hangi sayfada olduklarını bilsin'), hint: say('Without what follows the ? in the address.', 'Adresin ? işaretinden sonrası gönderilmez.') },

  { name: 'name', kind: 'text', group: 'people', attribute: 'name', label: say('Name of the visitor', 'Ziyaretçinin adı'), hint: say('When your page knows it. Nobody has checked it, so the bot takes it as a form of address only.', 'Sayfanız biliyorsa. Doğrulanmış sayılmaz; bot yalnızca hitap için kullanır.') },
  { name: 'sessionUrl', kind: 'text', group: 'people', attribute: 'session-url', label: say('Address of your sessions', 'Oturum adresiniz'), sample: '/api/wizmoni-session', hint: say('An address on your own site that opens a chat for whoever is signed in there.', 'Sitenizde, giriş yapmış kişiye sohbet açan adres.') },
  { name: 'signInUrl', kind: 'url', group: 'people', attribute: 'sign-in-url', seen: 'open', label: say('Your sign-in page', 'Giriş sayfanız'), hint: say('Shown when the bot only talks with people you know.', 'Bot yalnızca tanıdığınız kişilerle konuşuyorsa gösterilir.') },

  { name: 'css', kind: 'css', group: 'code', attribute: 'css', seen: 'open', label: say('CSS for the inside of the chat', 'Sohbetin içi için CSS'), sample: '[part~="header"] {\n  letter-spacing: 0.01em;\n}' },
  { name: 'stylesheet', kind: 'url', group: 'code', attribute: 'stylesheet', seen: 'open', label: say('The same from a file', 'Aynısı bir dosyadan') },
  {
    name: 'renderMessage', kind: 'code', group: 'code', attribute: null, seen: 'open', label: say('Draw messages yourself', 'Mesajları kendiniz çizin'),
    hint: say('A function that gives back an element, or null for the usual look.', 'Bir öğe döndüren fonksiyon; null döndürürse olağan görünüm kalır.'),
    sample: "(message) => {\n  if (message.event !== 'handoff') return null;\n  const box = document.createElement('p');\n  box.textContent = '👋 We are on our way.';\n  return box;\n}",
  },
  { name: 'nonce', kind: 'text', group: 'code', attribute: 'nonce', label: say('Nonce of your Content-Security-Policy', 'Content-Security-Policy nonce değeriniz'), hint: say('Only Safari before 16.4 needs it.', 'Yalnızca 16.4 öncesi Safari için gerekir.') },
];
