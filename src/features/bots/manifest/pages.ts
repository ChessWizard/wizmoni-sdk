import type { HeadlessPart, WidgetPart } from '../../../core/manifest';
import { say } from '../../../core/manifest';
import { FACES } from '../faces';
import { LANGUAGES } from '../widget/texts';
import { CONNECTION, GROUPS, OPTIONS } from './options';
import { TOKEN_GROUPS, presets, tokens } from './theme';

const LANGUAGE_NAMES: Record<keyof typeof LANGUAGES, string> = { en: 'English', tr: 'Türkçe', de: 'Deutsch', fr: 'Français', es: 'Español', ar: 'العربية' };

const languages = (fits: (name: string) => boolean = () => true) =>
  Object.entries(LANGUAGES).map(([code, texts]) => ({ code, name: LANGUAGE_NAMES[code as keyof typeof LANGUAGES], texts: Object.fromEntries(Object.entries(texts).filter(([name]) => fits(name))) }));

export const chatPart = (): WidgetPart => ({
  id: 'chat',
  kind: 'widget',
  name: say('Chat on your site', 'Sitenizde sohbet'),
  about: say('A finished chat for any page: twelve themes, six layouts, and every part of it yours to change.', 'Her sayfaya konabilen hazır sohbet: on iki tema, altı yerleşim ve değiştirebileceğiniz her parça.'),
  guide: 'bots/02-web-chat',
  icon: 'message',
  use: { tag: 'wizmoni-chat', create: 'createChat', define: 'defineChat', component: 'WizmoniChat', element: 'WizmoniChatElement', settings: 'ChatSettings', modules: { code: '@wizmoni/sdk/chat', element: '@wizmoni/sdk/element', react: '@wizmoni/sdk/react' } },
  connection: CONNECTION.map((option) => option.name),
  groups: GROUPS,
  options: [...CONNECTION, ...OPTIONS],
  theme: { option: 'theme', prefix: 'theme-', groups: TOKEN_GROUPS, tokens: tokens(), presets: presets() },
  texts: { option: 'texts', languages: languages() },
  events: [
    { name: 'ready', type: 'ChatConfig', about: say('The chat is on the page.', 'Sohbet sayfada hazır.'), sample: "chat.on('ready', (config) => console.log(config.bot.name));" },
    { name: 'open', type: 'null', about: say('It was opened.', 'Açıldı.'), sample: "chat.on('open', () => track('chat opened'));" },
    { name: 'close', type: 'null', about: say('It was closed.', 'Kapandı.'), sample: "chat.on('close', () => track('chat closed'));" },
    { name: 'message', type: 'ChatItem', about: say('The bot or your team wrote something new.', 'Bot ya da ekibiniz yeni bir şey yazdı.'), sample: "chat.on('message', (message) => console.log(message.author, message.text));" },
    { name: 'conversation', type: 'ChatConversation', about: say('A conversation began, went to your team, came back or ended.', 'Bir konuşma başladı, ekibe geçti, geri döndü ya da bitti.'), sample: "chat.on('conversation', ({ status }) => track(`chat ${status}`));" },
    { name: 'move', type: 'ChatMove', about: say('Its button or its window went to another place.', 'Düğmesi ya da penceresi başka bir yere gitti.'), sample: "chat.on('move', ({ part, position }) => console.log(part, position));" },
    { name: 'problem', type: 'ChatProblem', about: say('Something did not work.', 'Bir şey ters gitti.'), sample: "chat.on('problem', (problem) => report(problem.code));" },
  ],
  methods: [
    { name: 'open', type: '() => void', about: say('Opens the chat.', 'Sohbeti açar.'), sample: 'chat.open();' },
    { name: 'close', type: '() => void', about: say('Closes it.', 'Kapatır.'), sample: 'chat.close();' },
    { name: 'toggle', type: '() => void', about: say('Opens or closes it.', 'Açıksa kapatır, kapalıysa açar.'), sample: 'chat.toggle();' },
    { name: 'ask', type: '(text: string, options?: { files?: readonly File[] }) => void', about: say('Opens the chat and sends a message for the person.', 'Sohbeti açar ve kişi adına bir mesaj gönderir.'), sample: "chat.ask('Where is my order?');" },
    { name: 'moveTo', type: "(position: string | null, part?: 'button' | 'window') => void", about: say('Moves the button or the window: from the left and from the top of the page. Null puts it back.', 'Düğmeyi ya da pencereyi taşır: sayfanın solundan ve üstünden. null eski yerine koyar.'), sample: "chat.moveTo('85% 40%');" },
    { name: 'configure', type: '(options: Partial<ChatSettings>) => this', about: say('Changes options at any time; what you leave out stays.', 'Seçenekleri istediğiniz an değiştirir; yazmadıklarınız kalır.'), sample: "chat.configure({ mode: 'dark' });" },
    { name: 'on', type: '(event, handler) => () => void', about: say('Listens to an event; the function it gives back ends that.', 'Bir olayı dinler; döndürdüğü fonksiyon dinlemeyi bitirir.'), sample: "const stop = chat.on('message', handler);" },
    { name: 'destroy', type: '() => void', about: say('Takes the chat off the page for good.', 'Sohbeti sayfadan tamamen kaldırır.'), sample: 'chat.destroy();' },
    { name: 'client', type: 'ChatClient | null', about: say('The chat behind the window, with everything it can do.', 'Pencerenin arkasındaki sohbet ve yapabildiği her şey.'), sample: 'await chat.client?.askForPerson();' },
  ],
  slots: [
    { name: 'launcher', seen: 'closed', about: say('Takes the place of the button that opens the chat.', 'Sohbeti açan düğmenin yerine geçer.'), sample: '<img slot="launcher" src="/mascot.svg" alt="" width="60" />' },
    { name: 'header', seen: 'open', about: say('Takes the place of the face and the name in the header.', 'Başlıktaki yüzün ve adın yerine geçer.'), sample: '<strong slot="header">Acme</strong>' },
    { name: 'empty', seen: 'open', about: say('Takes the place of the greeting in an empty chat.', 'Boş sohbetteki karşılamanın yerine geçer.'), sample: '<p slot="empty">Welcome to <strong>Acme</strong>.</p>', sampleIn: { tr: '<p slot="empty"><strong>Acme</strong> mağazasına hoş geldiniz.</p>' } },
    { name: 'footer', seen: 'open', about: say('Adds a line under the place to write.', 'Yazma alanının altına bir satır ekler.'), sample: '<small slot="footer">Answers may be wrong.</small>', sampleIn: { tr: '<small slot="footer">Cevaplar yanlış olabilir.</small>' } },
  ],
  cssParts: [
    { group: say('Around it', 'Çevresi'), names: ['root', 'dock', 'launcher', 'badge', 'teaser', 'teaser-text', 'backdrop', 'selection'] },
    { group: say('The window', 'Pencere'), names: ['panel', 'paint', 'header', 'face', 'title', 'subtitle', 'menu-button', 'size-button', 'close-button', 'menu', 'grip'] },
    { group: say('The start', 'Başlangıç'), names: ['hero', 'greeting', 'starters', 'starter'] },
    { group: say('The conversation', 'Konuşma'), names: ['thread', 'messages', 'row', 'message', 'author', 'actions', 'copy', 'files', 'code', 'activity', 'event', 'time', 'problem', 'earlier', 'newest'] },
    { group: say('A message', 'Bir mesaj'), names: ['user-message', 'bot-message', 'team-message'] },
    { group: say('Writing', 'Yazma alanı'), names: ['composer', 'input', 'attach', 'send', 'notice', 'privacy'] },
    { group: say('Other views', 'Diğer görünümler'), names: ['history', 'conversation', 'new-conversation', 'gate', 'sign-in'] },
  ],
  triggers: [
    { name: 'data-wizmoni-open', about: say('A click opens the chat.', 'Tıklayınca sohbet açılır.'), sample: '<button data-wizmoni-open>Ask us</button>' },
    { name: 'data-wizmoni-ask', about: say('A click opens the chat and asks this.', 'Tıklayınca sohbet açılır ve bu soruyu sorar.'), sample: '<button data-wizmoni-ask="Where is my order?">Where is my order?</button>' },
    { name: 'data-wizmoni-close', about: say('A click closes the chat.', 'Tıklayınca sohbet kapanır.'), sample: '<button data-wizmoni-close>Close</button>' },
    { name: 'data-wizmoni-bot', about: say('Which chat is meant, on a page with more than one.', 'Sayfada birden fazla sohbet varsa hangisi olduğu.'), sample: '<button data-wizmoni-open data-wizmoni-bot="BOT_ID">Sales</button>' },
  ],
});

export const facePart = (): HeadlessPart => ({
  id: 'own',
  kind: 'headless',
  name: say('A design of your own', 'Kendi tasarımınız'),
  about: say('The chat without a face: it sends, streams, reconnects and remembers, and your own code draws it.', 'Yüzü olmayan sohbet: gönderir, akıtır, yeniden bağlanır, hatırlar; ekranı sizin kodunuz çizer.'),
  guide: 'bots/04-react',
  icon: 'palette',
  use: { client: 'ChatClient', options: 'ChatClientOptions', hook: 'useChat', text: 'MessageText', view: 'MarkdownView', mount: 'mountChat', component: 'Chat', modules: { code: '@wizmoni/sdk/chat', react: '@wizmoni/sdk/react' } },
  connection: CONNECTION.map((option) => option.name),
  faces: FACES,
  languages: languages((name) => FACES.some((face) => face.words.includes(name))),
  state: [
    { name: 'phase', type: "'idle' | 'loading' | 'ready' | 'signed-out' | 'failed'", about: say('How far the chat is.', 'Sohbetin hangi aşamada olduğu.') },
    { name: 'items', type: 'ChatItem[]', about: say('The messages, oldest first. The one being written grows in its place.', 'Mesajlar, eskiden yeniye. Yazılmakta olan yerinde büyür.') },
    { name: 'activity', type: "'thinking' | 'reading' | 'writing' | 'waiting' | null", about: say('What the bot is doing.', 'Botun o an ne yaptığı.') },
    { name: 'conversation', type: 'ChatConversation | null', about: say('The open conversation and its status.', 'Açık konuşma ve durumu.') },
    { name: 'history', type: 'ChatHistory | null', about: say('Earlier conversations, once they were asked for.', 'İstendikten sonra önceki konuşmalar.') },
    { name: 'unread', type: 'number', about: say('Answers nobody has looked at yet.', 'Henüz bakılmamış cevaplar.') },
    { name: 'config', type: 'ChatConfig | null', about: say('How the bot is set up in the console.', 'Botun paneldeki ayarları.') },
    { name: 'signedIn', type: 'boolean', about: say('Your site has signed this person in.', 'Kişi sitenizde giriş yapmış.') },
    { name: 'problem', type: 'ChatProblem | null', about: say('What did not work, and when to try again.', 'Neyin ters gittiği ve ne zaman yeniden denenebileceği.') },
  ],
  methods: [
    { name: 'send', type: '(text: string, options?: { files?: readonly File[] }) => Promise<void>', about: say('Sends a message. It is on screen at once.', 'Mesaj gönderir. Ekranda hemen görünür.') },
    { name: 'retry', type: '(key: string) => Promise<void>', about: say('Sends a message that failed once more.', 'Gönderilemeyen mesajı yeniden yollar.') },
    { name: 'rate', type: "(messageId: string, rating: 'up' | 'down' | null, comment?: string) => Promise<boolean>", about: say('Rates an answer.', 'Cevabı değerlendirir.') },
    { name: 'askForPerson', type: '() => Promise<boolean>', about: say('Hands the conversation to your team.', 'Konuşmayı ekibinize devreder.') },
    { name: 'finish', type: '() => Promise<boolean>', about: say('Ends the conversation.', 'Konuşmayı bitirir.') },
    { name: 'startNew', type: '() => void', about: say('Clears the screen for a new one.', 'Yeni konuşma için ekranı temizler.') },
    { name: 'loadHistory', type: '(options?: { more?: boolean }) => Promise<void>', about: say('Reads the earlier conversations.', 'Önceki konuşmaları okur.') },
    { name: 'openConversation', type: '(id: string) => Promise<void>', about: say('Shows an earlier conversation.', 'Önceki bir konuşmayı açar.') },
    { name: 'identityChanged', type: '() => Promise<void>', about: say('Call it after somebody signed in or out.', 'Biri giriş ya da çıkış yaptığında çağırın.') },
    { name: 'signOut', type: '() => Promise<void>', about: say('Ends the chat on this device.', 'Sohbeti bu cihazda kapatır.') },
  ],
  events: [
    { name: 'message', type: 'ChatItem', about: say('The bot or your team wrote something new.', 'Bot ya da ekibiniz yeni bir şey yazdı.') },
    { name: 'conversation', type: 'ChatConversation', about: say('A conversation began, went to your team, came back or ended.', 'Bir konuşma başladı, ekibe geçti, geri döndü ya da bitti.') },
    { name: 'problem', type: 'ChatProblem', about: say('Something did not work.', 'Bir şey ters gitti.') },
  ],
});
