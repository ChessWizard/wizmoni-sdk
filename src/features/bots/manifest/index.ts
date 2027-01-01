import type { Product } from '../../../core/manifest';
import { say } from '../../../core/manifest';
import { serverParts } from './calls';
import { chatPart, facePart } from './pages';

/** What the bots can do outside the console, as data. */
export const botsProduct = (): Product => ({
  id: 'bots',
  subject: 'bot',
  name: say('Bots', 'Botlar'),
  about: say('Your wizmoni bots on your own site, in your own software and wherever your people already are.', 'wizmoni botlarınız kendi sitenizde, kendi yazılımınızda ve insanların zaten bulunduğu her yerde.'),
  guide: 'bots/01-overview',
  icon: 'bot',
  asks: [
    say('A friendly chat for our Vue.js site, dark, with large round corners and three starter questions', 'Vue.js sitemiz için samimi bir sohbet: koyu, köşeleri iyice yuvarlak, üç başlangıç sorusu olsun'),
    say('A help desk drawn into the page of our React app, in our own design', 'React uygulamamızda sayfanın içine çizilen, kendi tasarımımızda bir yardım masası'),
    say('Send an order update over WhatsApp from Python when a parcel is on its way', "Kargo yola çıkınca Python'dan WhatsApp ile sipariş bilgisi gönder"),
    say('Write every hand-off to a person into our own system, with Node.js', 'Bir kişiye devredilen her konuşmayı Node.js ile kendi sistemimize yaz'),
  ],
  groups: [
    { id: 'pages', name: say('On your pages', 'Sayfalarınızda'), about: say('What visitors see and use on your site or in your app.', 'Ziyaretçinin sitenizde ya da uygulamanızda gördüğü ve kullandığı.'), parts: ['chat', 'own', 'sessions'] },
    { id: 'channels', name: say('In the channels people use', 'İnsanların kullandığı kanallarda'), about: say('Your server writes, notifies and joins; the bot goes on from there.', 'Sunucunuz yazar, haber verir, görüşmeye katar; gerisini bot sürdürür.'), parts: ['whatsapp', 'slack', 'meet'] },
    { id: 'software', name: say('In your own software', 'Kendi yazılımınızda'), about: say('Answers, conversations and events, where your code needs them.', 'Cevaplar, konuşmalar ve olaylar, kodunuzun ihtiyaç duyduğu yerde.'), parts: ['ask', 'conversations', 'events'] },
  ],
  parts: [chatPart(), facePart(), ...serverParts()],
});
