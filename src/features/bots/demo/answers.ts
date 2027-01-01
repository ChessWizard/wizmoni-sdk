export interface DemoQuestion {
  text: string;
  /** The names of the files sent along. */
  files: string[];
  /** How many questions came before it. */
  before: number;
  locale: string;
}

export interface DemoReply {
  text: string;
  /** The bot looks something up before it answers. */
  reads?: boolean;
  /** The bot hands the conversation to the team after it. */
  handOff?: boolean;
}

export type DemoAnswer = (question: DemoQuestion) => string | DemoReply | Promise<string | DemoReply>;

interface DemoWords {
  greeting: string;
  starters: string[];
  person: string;
}

const EN_WORDS: DemoWords = {
  greeting: 'Hi! I am Wiz. Ask me about orders, returns or prices.',
  starters: ['Where is my order?', 'How do I return something?', 'What does it cost?'],
  person: 'Hi, this is Mina from the team. I have read your messages; let me take a look.',
};

const TR_WORDS: DemoWords = {
  greeting: 'Merhaba! Ben Wiz. Siparişler, iadeler ya da fiyatlar hakkında bana sorabilirsin.',
  starters: ['Siparişim nerede?', 'İade nasıl yapılır?', 'Fiyatlar ne kadar?'],
  person: 'Merhaba, ben ekipten Mina. Yazdıklarını okudum, hemen bakıyorum.',
};

const isTurkish = (locale: string) => locale.toLowerCase().startsWith('tr');

export const demoWords = (language: string) => (isTurkish(language) ? TR_WORDS : EN_WORDS);

const PERSON = /\b(?:person|human|agent|someone|insan|yetkili|temsilci|biri)/i;

const EN: [RegExp, DemoReply][] = [
  [/track|where|order|parcel/i, { reads: true, text: 'Your order **#1042** left our warehouse this morning.\n\n| Step | When |\n|---|---|\n| Packed | Today, 08:10 |\n| On its way | Today, 09:45 |\n| At your door | **Tomorrow, before 18:00** |\n\nYou can [follow the parcel](https://example.com/track/1042) on its way.' }],
  [/return|refund|exchange/i, { text: 'Sending something back is easy:\n\n1. Open **My orders** and choose the item.\n2. Print the label, or show the code on your phone at the parcel shop.\n3. The money is back within **3 days** of its arrival.\n\nYou have 30 days, and returns are free.' }],
  [/deliver|shipping|how long/i, { text: 'Within **two days** of your order, and on weekdays before 18:00.\n\nYou get a message as soon as the parcel leaves our warehouse. Delivery is free from $50.' }],
  [/price|plan|cost|how much/i, { text: 'There are two plans:\n\n- **Solo**: $9 a month, for one person\n- **Team**: $29 a month, for up to ten\n\nBoth can be tried for 14 days, without a card. Which one sounds more like you?' }],
  [/code|api|install|sdk/i, { text: 'Three lines are enough:\n\n```js\nimport { createChat } from \'@wizmoni/sdk/chat\';\n\ncreateChat({ apiUrl, bot, publishableKey });\n```\n\nThe look can be changed with `preset`, `theme` or your own CSS.' }],
  [PERSON, { handOff: true, text: 'Of course. I am bringing in someone from the team; you can keep writing here.' }],
  [/^(?:hi|hey|hello)\b/i, { text: 'Hello! 👋 What can I do for you?' }],
  [/thank/i, { text: 'You are welcome! Is there anything else?' }],
];

const TR: [RegExp, DemoReply][] = [
  [/nerede|kargo|sipariş|takip/i, { reads: true, text: '**#1042** numaralı siparişin bu sabah depomuzdan çıktı.\n\n| Adım | Ne zaman |\n|---|---|\n| Paketlendi | Bugün, 08.10 |\n| Yolda | Bugün, 09.45 |\n| Kapında | **Yarın, 18.00\'den önce** |\n\n[Kargonu buradan izleyebilirsin](https://example.com/track/1042).' }],
  [/iade|değiş/i, { text: 'İade etmek kolay:\n\n1. **Siparişlerim** sayfasını aç ve ürünü seç.\n2. Etiketi yazdır ya da telefonundaki kodu şubede göster.\n3. Ürün bize ulaştıktan sonra **3 gün** içinde paran hesabında olur.\n\n30 günün var, iade ücretsiz.' }],
  [/teslimat|kaç gün/i, { text: 'Siparişinden sonra **iki gün** içinde, hafta içi saat 18.00\'den önce kapında.\n\nPaket depomuzdan çıkar çıkmaz sana haber veririz. 500 ₺ üzeri siparişlerde teslimat ücretsiz.' }],
  [/fiyat|plan|ücret|ne kadar/i, { text: 'İki plan var:\n\n- **Solo**: ayda 9 $, tek kişi için\n- **Takım**: ayda 29 $, on kişiye kadar\n\nİkisini de kart vermeden 14 gün deneyebilirsin. Hangisi sana daha uygun?' }],
  [/kod|api|kurulum|sdk/i, { text: 'Üç satır yeter:\n\n```js\nimport { createChat } from \'@wizmoni/sdk/chat\';\n\ncreateChat({ apiUrl, bot, publishableKey });\n```\n\nGörünümü `preset`, `theme` ya da kendi CSS\'inle değiştirebilirsin.' }],
  [PERSON, { handOff: true, text: 'Elbette. Ekipten birini çağırıyorum; bu arada buradan yazmaya devam edebilirsin.' }],
  [/^(?:selam|merhaba)/i, { text: 'Merhaba! 👋 Sana nasıl yardımcı olabilirim?' }],
  [/teşekkür|sağ ol/i, { text: 'Rica ederim! Başka bir şey var mı?' }],
];

/** The answers of the demo: a small shop that also knows how to install the SDK. */
export function demoAnswer({ text, files, locale }: DemoQuestion): DemoReply {
  const turkish = isTurkish(locale);
  if (files.length) return { reads: true, text: turkish ? `**${files[0]}** dosyasını aldım. Paketin köşesi ezilmiş görünüyor; sana hemen yenisini gönderebilirim. Olur mu?` : `Got **${files[0]}**. The corner of the parcel looks crushed; I can send you a new one right away. Shall I?` };
  const asked = turkish ? `${text}\n${text.toLocaleLowerCase('tr')}` : text;
  const known = (turkish ? TR : EN).find(([pattern]) => pattern.test(asked));
  if (known) return known[1];
  return { text: turkish ? 'Bu bir deneme sohbeti, o yüzden her şeyi bilmiyorum. **Siparişim nerede?** ya da **İade nasıl yapılır?** diye sorabilirsin.' : 'This is a demo, so I do not know everything. Try **Where is my order?** or **How do I return something?**' };
}
