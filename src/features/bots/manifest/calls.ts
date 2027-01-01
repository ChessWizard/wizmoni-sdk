import { SERVER_ROUTES } from '../../../core/api/routes';
import type { Choice, Field, Operation, ServerPart, Snippet, Words } from '../../../core/manifest';
import { say } from '../../../core/manifest';

const text = (name: string, label: Words, more: Partial<Field> = {}): Field => ({ name, kind: 'text', label, ...more });
const choices = (...values: [string, string, string][]): Choice[] => values.map(([value, en, tr]) => ({ value, label: say(en, tr) }));

const LIMIT: Field = { name: 'limit', kind: 'number', label: say('How many at a time', 'Bir seferde kaç tane') };
const ONCE = text('idempotencyKey', say('Your own id for this request', 'Bu istek için kendi kimliğiniz'), { hint: say('Sent again within a day, it is carried out once.', 'Bir gün içinde yeniden gönderilirse yalnızca bir kez yapılır.') });
const CONVERSATION = text('conversationId', say('Id of the conversation', 'Konuşmanın kimliği'), { required: true, sample: 'c_order' });
const TICKET = text('ticketId', say('Id of the ticket', 'Talebin kimliği'), { required: true, sample: 't_invoice' });
const MEETING = text('meetingId', say('Id of the meeting', 'Toplantının kimliği'), { required: true, sample: 'g_weekly' });
const NOTICE = text('noticeId', say('Id of the notice', 'Bildirimin kimliği'), { required: true, sample: 'C0OPS:1793000000.000100' });

const CHANNELS = choices(['web', 'Your site', 'Siteniz'], ['whatsapp', 'WhatsApp', 'WhatsApp'], ['slack', 'Slack', 'Slack'], ['meet', 'Google Meet', 'Google Meet']);
const STATUS = choices(['open', 'With the bot', 'Botta'], ['handoff', 'With the team', 'Ekipte'], ['closed', 'Ended', 'Bitti']);
const TONES = choices(['neutral', 'Neutral', 'Nötr'], ['info', 'Information', 'Bilgi'], ['success', 'Success', 'Başarı'], ['warning', 'Warning', 'Uyarı'], ['danger', 'Problem', 'Sorun']);
const PRIORITY = choices(['low', 'Low', 'Düşük'], ['normal', 'Normal', 'Normal'], ['high', 'High', 'Yüksek'], ['urgent', 'Urgent', 'Acil']);
const TICKET_STATUS = choices(['open', 'Open', 'Açık'], ['in_progress', 'Being worked on', 'Üzerinde çalışılıyor'], ['resolved', 'Resolved', 'Çözüldü']);
const ORDER = choices(['asc', 'Oldest first', 'Eskiden yeniye'], ['desc', 'Newest first', 'Yeniden eskiye']);

const ASK_FIELDS: Field[] = [
  { name: 'question', kind: 'long', label: say('Question', 'Soru'), required: true, sample: 'How long does delivery take?', sampleIn: { tr: 'Teslimat ne kadar sürer?' } },
  { name: 'length', kind: 'choice', label: say('Length of the answer', 'Cevabın uzunluğu'), choices: choices(['short', 'Short', 'Kısa'], ['medium', 'Medium', 'Orta'], ['long', 'Long', 'Uzun']) },
  { name: 'user', kind: 'json', label: say('Whose question it is', 'Soruyu soran'), hint: say('Counts towards that person’s daily limit.', 'O kişinin günlük sınırından düşer.'), samples: [{ label: say('A customer', 'Bir müşteri'), value: { id: 'user-42', name: 'Wizard' } }] },
  { name: 'attributes', kind: 'json', label: say('Facts about them', 'Kişi hakkında bilgiler'), samples: [{ label: say('Plan and seats', 'Plan ve kullanıcı sayısı'), value: { plan: 'team', seats: 12 } }] },
  { name: 'history', kind: 'json', label: say('What was said before', 'Önce konuşulanlar'), samples: [{ label: say('Two earlier turns', 'İki önceki mesaj'), value: [{ role: 'user', content: 'Do you deliver to Izmir?' }, { role: 'assistant', content: 'Yes, everywhere in Turkey.' }], valueIn: { tr: [{ role: 'user', content: 'İzmir’e teslimat yapıyor musunuz?' }, { role: 'assistant', content: 'Evet, Türkiye’nin her yerine.' }] } }] },
  text('project', say('Project the question is about', 'Sorunun ait olduğu proje'), { hint: say('Its short name in the console.', 'Paneldeki kısa adı.') }),
];
const ASK_DETAILS = ['length', 'user', 'attributes', 'history', 'project'];

type Route = keyof typeof SERVER_ROUTES;

const ROUTES: Record<string, Route> = {
  ask: 'bots.ask',
  stream: 'bots.ask',
  can: 'bots.get',
  get: 'bots.get',
  key: 'key.get',
  'whatsapp.conversationWith': 'conversations.list',
  'whatsapp.conversations': 'conversations.list',
  'slack.notify': 'slack.post',
  'tickets.find': 'tickets.list',
  'tickets.resolve': 'tickets.update',
  'tickets.reopen': 'tickets.update',
  'meet.join': 'meetings.create',
  'meet.list': 'meetings.list',
  'meet.get': 'meetings.get',
  'meet.report': 'meetings.report',
  'meet.check': 'meetings.item',
  'meet.leave': 'meetings.leave',
  'conversations.handOver': 'conversations.update',
  'conversations.reopen': 'conversations.update',
  'conversations.close': 'conversations.update',
  'conversations.follow': 'conversations.listen',
  'events.stream': 'events.listen',
};

const op = (id: string, label: Words, about: Words, rest: Omit<Operation, 'id' | 'call' | 'on' | 'label' | 'about' | 'http'> & Partial<Pick<Operation, 'on'>>): Operation => {
  const { method, path, ...more }: { method: string; path: string; once?: boolean } = SERVER_ROUTES[ROUTES[id] ?? (id as Route)];
  return { id, call: id, on: 'bot', label, about, http: { method, path, once: Boolean(more.once) }, ...rest };
};

const ASK: Operation[] = [
  op('ask', say('Ask and wait', 'Sor ve bekle'), say('Gives the whole answer once it is finished.', 'Cevap bitince tamamını verir.'), { scopes: ['bots:ask'], effect: 'read', args: ['question', [...ASK_DETAILS, 'idempotencyKey']], fields: [...ASK_FIELDS, ONCE], gives: 'value', result: 'answer' }),
  op('stream', say('Ask and read along', 'Sor ve yazılırken oku'), say('Gives the answer word by word, while it is written.', 'Cevabı yazılırken kelime kelime verir.'), { scopes: ['bots:ask'], effect: 'read', args: ['question', ASK_DETAILS], fields: ASK_FIELDS, gives: 'answer', result: 'answer' }),
  op('can', say('Can it do this?', 'Bunu yapabilir mi?'), say('Whether the bot has a channel, switched on, and can do something there.', 'Botun bir kanalı açık mı ve orada bir şeyi yapabiliyor mu.'), {
    scopes: ['bots:read'], effect: 'read', args: ['channel', 'ability'], gives: 'value', result: 'isPossible',
    fields: [{ name: 'channel', kind: 'choice', label: say('Channel', 'Kanal'), choices: CHANNELS, required: true, sample: 'whatsapp' }, text('ability', say('What it should do', 'Yapması istenen'), { sample: 'template', hint: say('Such as text, template, ticket or join.', 'text, template, ticket ya da join gibi.') })],
  }),
  op('get', say('What the bot can do', 'Bot neler yapabilir'), say('The bot with its channels and their abilities.', 'Bot, kanalları ve yapabildikleri.'), { scopes: ['bots:read'], effect: 'read', args: [], fields: [], gives: 'value', result: 'details' }),
  op('bots.list', say('Your bots', 'Botlarınız'), say('Every bot this key reaches.', 'Bu anahtarın ulaştığı bütün botlar.'), { on: 'client', scopes: ['bots:read'], effect: 'read', args: [], fields: [], gives: 'value', result: 'bots' }),
  op('key', say('This key', 'Bu anahtar'), say('What the key may do, and the version of the server.', 'Anahtarın izinleri ve sunucunun sürümü.'), { on: 'client', scopes: [], effect: 'read', args: [], fields: [], gives: 'value', result: 'key' }),
];

const SESSIONS: Operation[] = [
  op('sessions.create', say('Open a chat for a person', 'Bir kişiye sohbet aç'), say('Your server vouches for who they are; their conversations follow them from device to device.', 'Kim olduğuna sunucunuz kefil olur; konuşmaları cihazdan cihaza onunla gelir.'), {
    scopes: ['sessions:write'], effect: 'write', args: [['user', 'attributes', 'ttlSeconds']], gives: 'value', result: 'session',
    fields: [
      { name: 'user', kind: 'json', label: say('The person, from your own sign-in', 'Kişi, kendi girişinizden'), required: true, sample: { id: 'user-42', name: 'Wizard', email: 'wizard@example.com' } },
      { name: 'attributes', kind: 'json', label: say('Facts the bot may use', 'Botun kullanabileceği bilgiler'), sample: { plan: 'team', customerSince: 2021 } },
      { name: 'ttlSeconds', kind: 'number', label: say('How long it lasts, in seconds', 'Süresi, saniye') },
    ],
  }),
  op('sessions.revokeUser', say('Close every chat of a person', 'Kişinin bütün sohbetlerini kapat'), say('For example when they sign out.', 'Örneğin çıkış yaptığında.'), { scopes: ['sessions:write'], effect: 'write', args: ['userId'], fields: [text('userId', say('Your id for the person', 'Kişinin sizdeki kimliği'), { required: true, sample: 'user-42' })], gives: 'value', result: 'closed' }),
  op('sessions.revoke', say('Close one chat', 'Tek bir sohbeti kapat'), say('By the id that opening it gave you.', 'Açarken aldığınız kimlikle.'), { scopes: ['sessions:write'], effect: 'write', args: ['sessionId'], fields: [text('sessionId', say('Id of the session', 'Oturumun kimliği'), { required: true, sample: 's_wizard' })], gives: 'nothing', result: 'done' }),
];

const WHATSAPP_MESSAGES = [
  { label: say('Words', 'Metin'), value: { type: 'text', text: 'Your order 1042 is on its way.' }, valueIn: { tr: { type: 'text', text: '1042 numaralı siparişiniz yola çıktı.' } } },
  { label: say('Buttons', 'Düğmeler'), value: { type: 'buttons', text: 'Is tomorrow a good day for the delivery?', buttons: [{ id: 'yes', label: 'Yes' }, { id: 'later', label: 'Another day' }] }, valueIn: { tr: { type: 'buttons', text: 'Teslimat için yarın uygun mu?', buttons: [{ id: 'yes', label: 'Evet' }, { id: 'later', label: 'Başka gün' }] } } },
  { label: say('List', 'Liste'), value: { type: 'list', text: 'When should we come?', button: 'Choose a time', sections: [{ rows: [{ id: 'am', label: 'Morning', description: '8 to 12' }, { id: 'pm', label: 'Afternoon', description: '12 to 18' }] }] }, valueIn: { tr: { type: 'list', text: 'Ne zaman gelelim?', button: 'Saat seçin', sections: [{ rows: [{ id: 'am', label: 'Sabah', description: '8-12 arası' }, { id: 'pm', label: 'Öğleden sonra', description: '12-18 arası' }] }] } } },
  { label: say('Document', 'Belge'), value: { type: 'media', media: 'document', url: 'https://shop.example.com/invoice.pdf', filename: 'Invoice 1042.pdf', caption: 'Your invoice' }, valueIn: { tr: { type: 'media', media: 'document', url: 'https://shop.example.com/invoice.pdf', filename: 'Fatura 1042.pdf', caption: 'Faturanız' } } },
  { label: say('Link', 'Bağlantı'), value: { type: 'link', text: 'Follow your parcel', label: 'Open', url: 'https://shop.example.com/track/1042' }, valueIn: { tr: { type: 'link', text: 'Kargonuzu izleyin', label: 'Aç', url: 'https://shop.example.com/track/1042' } } },
  { label: say('Where are you?', 'Neredesiniz?'), value: { type: 'location', text: 'Where should we bring it?' }, valueIn: { tr: { type: 'location', text: 'Nereye getirelim?' } } },
  { label: say('Template', 'Şablon'), value: { type: 'template', name: 'order_ready', language: 'en', values: ['1042'] }, valueIn: { tr: { type: 'template', name: 'order_ready', language: 'tr', values: ['1042'] } } },
];

const WHATSAPP: Operation[] = [
  op('whatsapp.send', say('Send a message', 'Mesaj gönder'), say('Words, buttons, lists, files, links or an approved template.', 'Metin, düğme, liste, dosya, bağlantı ya da onaylı şablon.'), {
    scopes: ['whatsapp:send'], effect: 'send', args: ['to', 'message', ['name', 'ignoreWindow', 'channelId', 'idempotencyKey']], gives: 'value', result: 'sent',
    fields: [
      text('to', say('Number with its country code', 'Ülke koduyla numara'), { required: true, sample: '+31612345678' }),
      { name: 'message', kind: 'json', label: say('Message', 'Mesaj'), required: true, sample: WHATSAPP_MESSAGES[0]?.value, sampleIn: WHATSAPP_MESSAGES[0]?.valueIn, samples: WHATSAPP_MESSAGES },
      text('name', say('Name of the person', 'Kişinin adı'), { sample: 'Wizard' }),
      { name: 'ignoreWindow', kind: 'flag', label: say('Send although they have been quiet for a day', 'Bir gündür yazmamış olsa da gönder') },
      text('channelId', say('Number to send from', 'Gönderen numara'), { hint: say('Only when the bot has more than one.', 'Yalnızca botun birden fazla numarası varsa.') }),
      ONCE,
    ],
  }),
  op('whatsapp.conversationWith', say('The conversation with a number', 'Bir numarayla konuşma'), say('The latest one, or null.', 'En son konuşma ya da null.'), { scopes: ['conversations:read'], effect: 'read', args: ['number'], fields: [text('number', say('Number', 'Numara'), { required: true, sample: '+31612345678' })], gives: 'value', result: 'conversation' }),
  op('whatsapp.conversations', say('Conversations on WhatsApp', 'WhatsApp konuşmaları'), say('Newest first.', 'Yeniden eskiye.'), { scopes: ['conversations:read'], effect: 'read', args: [['status', 'search', 'limit']], fields: [{ name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: STATUS }, text('search', say('Containing', 'İçinde geçen')), LIMIT], gives: 'list', result: 'conversations' }),
];

const NOTICE_FIELDS: Field[] = [
  text('title', say('Title', 'Başlık'), { sample: 'Nightly import', sampleIn: { tr: 'Gece aktarımı' } }),
  { name: 'text', kind: 'long', label: say('Text', 'Metin'), sample: 'Reading **48,210** products…', sampleIn: { tr: '**48.210** ürün okunuyor…' }, hint: say('Markdown.', 'Markdown.') },
  { name: 'tone', kind: 'choice', label: say('Color of the card', 'Kartın rengi'), choices: TONES, sample: 'info' },
  { name: 'fields', kind: 'json', label: say('Fields', 'Alanlar'), sample: [{ label: 'Started by', value: 'the schedule' }], sampleIn: { tr: [{ label: 'Başlatan', value: 'zamanlama' }] } },
  { name: 'links', kind: 'json', label: say('Links', 'Bağlantılar'), sample: [{ label: 'Open the log', url: 'https://jobs.example.com/runs/88' }], sampleIn: { tr: [{ label: 'Kaydı aç', url: 'https://jobs.example.com/runs/88' }] } },
  text('footer', say('Small print', 'Alt satır')),
];

const SLACK: Operation[] = [
  op('slack.notify', say('Post a notice', 'Bildirim gönder'), say('A card in a channel your team reads.', 'Ekibinizin okuduğu kanala bir kart.'), {
    scopes: ['slack:send'], effect: 'send', args: [['title', 'text', 'tone', 'fields', 'links', 'footer', 'room', 'replyTo'], ['idempotencyKey']], gives: 'value', result: 'notice',
    fields: [...NOTICE_FIELDS, text('room', say('Slack channel id', 'Slack kanal kimliği'), { hint: say('Left out: the channel set for the bot.', 'Boş bırakırsanız botun ayarındaki kanal.') }), text('replyTo', say('Under this notice', 'Şu bildirimin altına')), ONCE],
  }),
  op('slack.update', say('Change a notice', 'Bildirimi değiştir'), say('In its place, for example from “started” to “done”.', 'Yerinde; örneğin “başladı”dan “bitti”ye.'), { scopes: ['slack:send'], effect: 'send', args: ['noticeId', ['title', 'text', 'tone', 'fields', 'links', 'footer']], fields: [NOTICE, ...NOTICE_FIELDS.map((field) => (field.name === 'text' ? { ...field, sample: 'Done in **4 minutes**.', sampleIn: { tr: '**4 dakikada** bitti.' } } : field.name === 'tone' ? { ...field, sample: 'success' } : field))], gives: 'value', result: 'notice' }),
];

const TICKETS: Operation[] = [
  op('tickets.create', say('Open a ticket', 'Talep aç'), say('A card in Slack that your team takes, answers and resolves.', 'Ekibinizin Slack’te üstlendiği, cevapladığı ve çözdüğü bir kart.'), {
    scopes: ['tickets:write'], effect: 'send', args: [['title', 'body', 'priority', 'requester', 'fields', 'labels', 'reference', 'conversationId', 'room'], ['idempotencyKey']], gives: 'value', result: 'ticket',
    fields: [
      text('title', say('Title', 'Başlık'), { required: true, sample: 'The invoice page is empty', sampleIn: { tr: 'Fatura sayfası boş' } }),
      { name: 'body', kind: 'long', label: say('What happened', 'Ne oldu'), sample: 'Since this morning, `/invoices` shows nothing for **three customers**.', sampleIn: { tr: 'Bu sabahtan beri `/invoices` **üç müşteride** hiçbir şey göstermiyor.' } },
      { name: 'priority', kind: 'choice', label: say('Priority', 'Öncelik'), choices: PRIORITY, sample: 'high' },
      { name: 'requester', kind: 'json', label: say('Who asks', 'Talep eden'), sample: { id: 'user-42', name: 'Wizard', email: 'wizard@example.com' } },
      { name: 'fields', kind: 'json', label: say('Fields', 'Alanlar'), sample: [{ label: 'Plan', value: 'Team' }], sampleIn: { tr: [{ label: 'Plan', value: 'Takım' }] } },
      { name: 'labels', kind: 'json', label: say('Labels', 'Etiketler'), sample: ['billing'], sampleIn: { tr: ['fatura'] } },
      text('reference', say('Your own id', 'Sizdeki kimlik'), { hint: say('A second ticket with the same one is refused.', 'Aynı kimlikle ikinci bir talep açılmaz.') }),
      text('conversationId', say('Belongs to the conversation', 'Ait olduğu konuşma'), { hint: say('What the team writes in Slack then goes to the person.', 'Ekibin Slack’te yazdığı doğrudan kişiye gider.') }),
      text('room', say('Slack channel id', 'Slack kanal kimliği')),
      ONCE,
    ],
  }),
  op('tickets.list', say('Tickets', 'Talepler'), say('Newest first.', 'Yeniden eskiye.'), { scopes: ['tickets:read'], effect: 'read', args: [['status', 'reference', 'limit']], fields: [{ name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: TICKET_STATUS }, text('reference', say('Your own id', 'Sizdeki kimlik')), LIMIT], gives: 'list', result: 'tickets' }),
  op('tickets.get', say('One ticket', 'Tek talep'), say('With everything on its card.', 'Kartındaki her şeyle.'), { scopes: ['tickets:read'], effect: 'read', args: ['ticketId'], fields: [TICKET], gives: 'value', result: 'ticket' }),
  op('tickets.find', say('Find by your own id', 'Kendi kimliğinizle bul'), say('The ticket you opened with this reference, or null.', 'Bu referansla açtığınız talep ya da null.'), { scopes: ['tickets:read'], effect: 'read', args: ['reference'], fields: [text('reference', say('Your own id', 'Sizdeki kimlik'), { required: true, sample: 'case-7' })], gives: 'value', result: 'ticket' }),
  op('tickets.update', say('Change a ticket', 'Talebi değiştir'), say('Title, priority, who has it, or its status.', 'Başlığı, önceliği, kimde olduğu ya da durumu.'), {
    scopes: ['tickets:write'], effect: 'send', args: ['ticketId', ['title', 'body', 'status', 'priority', 'assignee', 'labels']], gives: 'value', result: 'ticket',
    fields: [TICKET, { name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: TICKET_STATUS }, { name: 'priority', kind: 'choice', label: say('Priority', 'Öncelik'), choices: PRIORITY, sample: 'urgent' }, text('assignee', say('Who has it', 'Üstlenen'), { sample: 'Mina' }), text('title', say('Title', 'Başlık')), { name: 'body', kind: 'long', label: say('What happened', 'Ne oldu') }, { name: 'labels', kind: 'json', label: say('Labels', 'Etiketler') }],
  }),
  op('tickets.comment', say('Write under a ticket', 'Talebin altına yaz'), say('It appears in the thread of the card.', 'Kartın yazışmasında görünür.'), { scopes: ['tickets:write'], effect: 'send', args: ['ticketId', ['text', 'author']], fields: [TICKET, { name: 'text', kind: 'long', label: say('Comment', 'Yorum'), required: true, sample: 'Two more customers wrote about this.', sampleIn: { tr: 'İki müşteri daha bunu yazdı.' } }, text('author', say('Who writes', 'Yazan'))], gives: 'value', result: 'entry' }),
  op('tickets.entries', say('What was written', 'Yazılanlar'), say('Comments and changes, from Slack, the console, the chat and your code.', 'Slack, panel, sohbet ve kodunuzdan gelen yorumlar ve değişiklikler.'), { scopes: ['tickets:read'], effect: 'read', args: ['ticketId', ['order', 'limit']], fields: [TICKET, { name: 'order', kind: 'choice', label: say('Order', 'Sıra'), choices: ORDER }, LIMIT], gives: 'list', result: 'entries' }),
  op('tickets.resolve', say('Resolve', 'Çözüldü yap'), say('Marks the ticket as done.', 'Talebi bitmiş sayar.'), { scopes: ['tickets:write'], effect: 'send', args: ['ticketId'], fields: [TICKET], gives: 'value', result: 'ticket' }),
  op('tickets.reopen', say('Open again', 'Yeniden aç'), say('Puts it back in the queue.', 'Yeniden sıraya alır.'), { scopes: ['tickets:write'], effect: 'send', args: ['ticketId'], fields: [TICKET], gives: 'value', result: 'ticket' }),
];

const MEET: Operation[] = [
  op('meet.join', say('Send the bot to a call', 'Botu toplantıya gönder'), say('Now or at a time. People in the call see it join.', 'Hemen ya da belli bir saatte. Toplantıdakiler katıldığını görür.'), {
    scopes: ['meetings:write'], effect: 'send', args: ['url', ['title', 'mode', 'joinAt', 'project', 'channelId', 'idempotencyKey']], gives: 'value', result: 'meeting',
    fields: [
      text('url', say('Address of the call', 'Toplantı adresi'), { required: true, sample: 'https://meet.google.com/abc-defg-hij' }),
      text('title', say('Title', 'Başlık'), { sample: 'Weekly planning', sampleIn: { tr: 'Haftalık planlama' } }),
      { name: 'mode', kind: 'choice', label: say('What it does there', 'Orada ne yapsın'), choices: choices(['notes', 'Listens and writes the notes', 'Dinler ve not tutar'], ['chat', 'Also answers in the chat', 'Sohbette de cevap verir'], ['voice', 'Also speaks', 'Konuşur da']), sample: 'notes' },
      { name: 'joinAt', kind: 'time', label: say('When it joins', 'Ne zaman katılsın'), hint: say('Left out: now.', 'Boş bırakırsanız hemen.') },
      text('project', say('Project the meeting is about', 'Toplantının ait olduğu proje')),
      text('channelId', say('Meeting connection', 'Toplantı bağlantısı'), { hint: say('Only when the bot has more than one.', 'Yalnızca birden fazlaysa.') }),
      ONCE,
    ],
  }),
  op('meet.list', say('Meetings', 'Toplantılar'), say('Planned, running and past ones.', 'Planlanan, süren ve biten toplantılar.'), { scopes: ['meetings:read'], effect: 'read', args: [['status', 'limit']], fields: [{ name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: choices(['scheduled', 'Planned', 'Planlandı'], ['joining', 'Joining', 'Katılıyor'], ['waiting', 'Waiting to be let in', 'İçeri alınmayı bekliyor'], ['in_call', 'In the call', 'Toplantıda'], ['ended', 'Over', 'Bitti'], ['failed', 'Failed', 'Başarısız']) }, LIMIT], gives: 'list', result: 'meetings' }),
  op('meet.get', say('One meeting', 'Tek toplantı'), say('With its transcript, notes and action items.', 'Dökümü, notları ve yapılacaklarıyla.'), { scopes: ['meetings:read'], effect: 'read', args: ['meetingId'], fields: [MEETING], gives: 'value', result: 'details' }),
  op('meet.report', say('The notes', 'Notlar'), say('Written now when there are none yet, and waited for.', 'Yoksa şimdi yazılır ve beklenir.'), { scopes: ['meetings:write'], effect: 'write', args: ['meetingId', ['again']], fields: [MEETING, { name: 'again', kind: 'flag', label: say('Write them again', 'Yeniden yaz') }], gives: 'value', result: 'details' }),
  op('meet.check', say('Tick an action item', 'Yapılacağı işaretle'), say('Or take the tick away.', 'Ya da işareti kaldır.'), { scopes: ['meetings:write'], effect: 'write', args: ['meetingId', 'itemId', 'done'], fields: [MEETING, text('itemId', say('Id of the item', 'Maddenin kimliği'), { required: true, sample: 'i_mail' }), { name: 'done', kind: 'flag', label: say('Done', 'Yapıldı'), sample: true }], gives: 'nothing', result: 'done' }),
  op('meet.leave', say('Leave the call', 'Toplantıdan çık'), say('Or call off a planned one.', 'Ya da planlananı iptal et.'), { scopes: ['meetings:write'], effect: 'send', args: ['meetingId'], fields: [MEETING], gives: 'value', result: 'meeting' }),
];

const PERIOD: Field[] = [
  { name: 'from', kind: 'time', label: say('Something was said since', 'Şu andan beri yazılmış') },
  { name: 'to', kind: 'time', label: say('Began before', 'Şundan önce başlamış') },
];

const CONVERSATIONS: Operation[] = [
  op('conversations.list', say('Conversations', 'Konuşmalar'), say('On every channel, newest first.', 'Bütün kanallarda, yeniden eskiye.'), { scopes: ['conversations:read'], effect: 'read', args: [['channel', 'status', 'contact', 'search', 'from', 'to', 'limit']], fields: [{ name: 'channel', kind: 'choice', label: say('Channel', 'Kanal'), choices: CHANNELS }, { name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: STATUS }, text('contact', say('With this person', 'Şu kişiyle'), { hint: say('A phone number, or the id of your own user.', 'Telefon numarası ya da sizdeki kullanıcı kimliği.') }), text('search', say('Containing', 'İçinde geçen')), ...PERIOD, LIMIT], gives: 'list', result: 'conversations' }),
  op('conversations.get', say('One conversation', 'Tek konuşma'), say('Who writes on which channel, and who answers there now.', 'Kim hangi kanaldan yazıyor ve orada şu an kim cevap veriyor.'), { scopes: ['conversations:read'], effect: 'read', args: ['conversationId'], fields: [CONVERSATION], gives: 'value', result: 'conversation' }),
  op('conversations.messages', say('Messages', 'Mesajlar'), say('Of one conversation.', 'Tek bir konuşmanın.'), { scopes: ['conversations:read'], effect: 'read', args: ['conversationId', ['order', 'limit']], fields: [CONVERSATION, { name: 'order', kind: 'choice', label: say('Order', 'Sıra'), choices: ORDER }, LIMIT], gives: 'list', result: 'messages' }),
  op('conversations.reply', say('Answer as the team', 'Ekip olarak cevapla'), say('On the channel the conversation is on.', 'Konuşma hangi kanaldaysa orada.'), { scopes: ['conversations:write'], effect: 'send', args: ['conversationId', ['text', 'author'], ['idempotencyKey']], fields: [CONVERSATION, { name: 'text', kind: 'long', label: say('Answer', 'Cevap'), required: true, sample: 'Hi, this is Mina from the store. I am looking into it.', sampleIn: { tr: 'Merhaba, ben mağazadan Mina. Hemen bakıyorum.' } }, text('author', say('Who answers', 'Cevaplayan'), { sample: 'Mina' }), ONCE], gives: 'value', result: 'message' }),
  op('conversations.handOver', say('Hand over to the team', 'Ekibe devret'), say('The bot stops answering there.', 'Bot orada cevap vermeyi bırakır.'), { scopes: ['conversations:write'], effect: 'write', args: ['conversationId'], fields: [CONVERSATION], gives: 'value', result: 'conversation' }),
  op('conversations.reopen', say('Give back to the bot', 'Bota geri ver'), say('The bot answers again.', 'Bot yeniden cevaplar.'), { scopes: ['conversations:write'], effect: 'write', args: ['conversationId'], fields: [CONVERSATION], gives: 'value', result: 'conversation' }),
  op('conversations.close', say('End it', 'Bitir'), say('Writing again opens it once more.', 'Yeniden yazılırsa tekrar açılır.'), { scopes: ['conversations:write'], effect: 'write', args: ['conversationId'], fields: [CONVERSATION], gives: 'value', result: 'conversation' }),
  op('conversations.follow', say('Follow as it happens', 'Olurken izle'), say('Every message and change of one conversation.', 'Bir konuşmadaki her mesaj ve değişiklik.'), { scopes: ['conversations:read'], effect: 'read', args: ['conversationId', ['after']], fields: [CONVERSATION, text('after', say('After this message', 'Şu mesajdan sonra'))], gives: 'events', result: 'event' }),
  op('conversations.export', say('Take whole conversations', 'Konuşmaları bütünüyle al'), say('One after the other, with their messages.', 'Mesajlarıyla birlikte, sırayla.'), { scopes: ['conversations:read'], effect: 'read', args: [['channel', 'status', ...PERIOD.map((field) => field.name)]], fields: [{ name: 'channel', kind: 'choice', label: say('Channel', 'Kanal'), choices: CHANNELS }, { name: 'status', kind: 'choice', label: say('Status', 'Durum'), choices: STATUS }, ...PERIOD], gives: 'events', result: 'item' }),
  op('conversations.delete', say('Delete a conversation', 'Konuşmayı sil'), say('With its messages, for good.', 'Mesajlarıyla birlikte, geri dönüşsüz.'), { scopes: ['conversations:delete'], effect: 'write', args: ['conversationId'], fields: [CONVERSATION], gives: 'nothing', result: 'done' }),
  op('contacts.delete', say('Forget a person', 'Bir kişiyi unut'), say('Everything the bot knows about them, for good.', 'Botun o kişi hakkında bildiği her şey, geri dönüşsüz.'), { scopes: ['conversations:delete'], effect: 'write', args: ['contactId', ['tickets']], fields: [text('contactId', say('Phone number or your own id', 'Telefon numarası ya da sizdeki kimlik'), { required: true, sample: '31612345678' }), { name: 'tickets', kind: 'flag', label: say('Their tickets as well', 'Talepleri de silinsin') }], gives: 'value', result: 'deleted' }),
  op('storage.get', say('How conversations are kept', 'Konuşmalar nasıl saklanıyor'), say('For how long, and in which database.', 'Ne kadar süreyle ve hangi veritabanında.'), { scopes: ['storage:read'], effect: 'read', args: [], fields: [], gives: 'value', result: 'storage' }),
  op('storage.update', say('Change how they are kept', 'Saklamayı değiştir'), say('Keeping less deletes what is no longer kept within minutes.', 'Daha az saklamak, artık saklanmayanı dakikalar içinde siler.'), {
    scopes: ['storage:write'], effect: 'write', args: [['keep', 'quietHours', 'days', 'mask']], gives: 'value', result: 'storage',
    fields: [{ name: 'keep', kind: 'choice', label: say('What is kept', 'Saklanan'), choices: choices(['all', 'Everything', 'Her şey'], ['needed', 'Only while it is needed', 'Yalnızca gerektiği sürece']) }, { name: 'days', kind: 'number', label: say('Days', 'Gün'), sample: 90 }, { name: 'quietHours', kind: 'number', label: say('Hours of quiet before it is deleted', 'Silinmeden önceki sessiz saat') }, { name: 'mask', kind: 'flag', label: say('Hide card numbers and passwords', 'Kart numarası ve parolalar gizlensin'), sample: true }],
  }),
];

const EVENT_TYPES = 'message.created,message.updated,conversation.updated,conversation.deleted,ticket.created,ticket.updated,ticket.commented,meeting.updated';

const EVENTS: Operation[] = [
  op('events.stream', say('Follow what happens', 'Olanları izle'), say('Connects again by itself and goes on where it was.', 'Kopunca kendi bağlanır ve kaldığı yerden sürer.'), { on: 'client', scopes: ['events:read', 'conversations:read', 'tickets:read', 'meetings:read'], effect: 'read', args: [['types', 'bot', 'after']], fields: [{ name: 'types', kind: 'json', label: say('Only these kinds', 'Yalnızca şu türler'), samples: [{ label: say('Every kind', 'Bütün türler'), value: EVENT_TYPES.split(',') }, { label: say('Messages', 'Mesajlar'), value: ['message.created', 'message.updated'] }, { label: say('Tickets', 'Talepler'), value: ['ticket.created', 'ticket.updated', 'ticket.commented'] }] }, text('bot', say('Only of this bot', 'Yalnızca şu botun')), text('after', say('After this event', 'Şu olaydan sonra'))], gives: 'events', result: 'event' }),
  op('events.list', say('What happened since', 'O andan beri olanlar'), say('One page after a cursor, oldest first. Events are kept for seven days.', 'Bir imleçten sonraki sayfa, eskiden yeniye. Olaylar yedi gün durur.'), { on: 'client', scopes: ['events:read', 'conversations:read', 'tickets:read', 'meetings:read'], effect: 'read', args: [['after', 'types', 'bot', 'limit']], fields: [text('after', say('After this event', 'Şu olaydan sonra'), { sample: '0' }), { name: 'types', kind: 'json', label: say('Only these kinds', 'Yalnızca şu türler') }, text('bot', say('Only of this bot', 'Yalnızca şu botun')), LIMIT], gives: 'value', result: 'page' }),
];

const SNIPPETS: Record<'ask' | 'sessions' | 'whatsapp' | 'slack' | 'meet' | 'events', Snippet[]> = {
  ask: [
    { id: 'talk', name: say('Questions that follow one another', 'Birbirini izleyen sorular'), about: say('It remembers what was said and sends it along.', 'Konuşulanı hatırlar ve soruyla birlikte gönderir.'), code: "const talk = wizmoni.bot('BOT_ID').talk({ user: { id: 'user-42' } });\n\nawait talk.ask('Do you deliver to Izmir?');\nconst answer = await talk.ask('And how long does it take?');\nconsole.log(answer.text);" },
    { id: 'response', name: say('Pass the words on to your page', 'Kelimeleri sayfanıza aktarın'), about: say('The answer of your own server grows as the bot writes.', 'Bot yazdıkça sunucunuzun cevabı da büyür.'), code: "export function POST(request: Request) {\n  const answer = wizmoni.bot('BOT_ID').stream('What is new in version 3?', { signal: request.signal });\n  return new Response(answer.toReadableStream(), { headers: { 'content-type': 'text/plain; charset=utf-8' } });\n}" },
  ],
  sessions: [
    { id: 'signOut', name: say('When somebody signs out', 'Biri çıkış yaptığında'), about: say('Close their chats on the server and tell the page.', 'Sohbetlerini sunucuda kapatın, sayfaya da söyleyin.'), code: "await wizmoni.bot('BOT_ID').sessions.revokeUser(user.id);" },
  ],
  whatsapp: [
    { id: 'window', name: say('When the 24 hours are over', '24 saat dolduğunda'), about: say('Try words first, then an approved template.', 'Önce metin, olmazsa onaylı şablon.'), code: "import { isApiError } from '@wizmoni/sdk';\n\ntry {\n  await wizmoni.bot('BOT_ID').whatsapp.send(to, 'Your order 1042 is ready.');\n} catch (error) {\n  if (!isApiError(error, 'whatsapp_window_closed')) throw error;\n  await wizmoni.bot('BOT_ID').whatsapp.send(to, { type: 'template', name: 'order_ready', language: 'en', values: ['1042'] });\n}" },
    { id: 'delivery', name: say('Did it arrive?', 'Ulaştı mı?'), about: say('Follow one message from sent to read.', 'Bir mesajı gönderildiden okunduya kadar izleyin.'), code: "const { message, conversationId } = await wizmoni.bot('BOT_ID').whatsapp.send(to, 'See you tomorrow!');\n\nfor await (const event of wizmoni.bot('BOT_ID').conversations.follow(conversationId, { after: message.id })) {\n  if (event.type === 'message' && event.message.id === message.id) console.log(event.message.delivery);\n}" },
  ],
  slack: [
    { id: 'answers', name: say('What the team writes comes back', 'Ekibin yazdığı size döner'), about: say('Follow the comments and changes of your tickets.', 'Taleplerin yorumlarını ve değişikliklerini izleyin.'), code: "wizmoni.events.subscribe({\n  bot: 'BOT_ID',\n  on: {\n    'ticket.commented': ({ ticket, entry }) => {\n      if (entry.source === 'slack') console.log(ticket.reference, entry.author, entry.text);\n    },\n    'ticket.updated': ({ ticket }) => console.log(ticket.reference, ticket.status),\n  },\n});" },
  ],
  meet: [
    { id: 'finished', name: say('Take the notes when a call is over', 'Toplantı bitince notları alın'), about: say('Your own system gets the summary and the action items.', 'Özet ve yapılacaklar kendi sisteminize gelir.'), code: "wizmoni.events.subscribe({\n  bot: 'BOT_ID',\n  on: {\n    'meeting.updated': async ({ meeting }) => {\n      if (meeting.report !== 'ready') return;\n      const { report, items } = await wizmoni.bot('BOT_ID').meet.get(meeting.id);\n      console.log(report?.summary, items);\n    },\n  },\n});" },
  ],
  events: [
    { id: 'worker', name: say('A program that misses nothing', 'Hiçbir şeyi kaçırmayan program'), about: say('Keep the cursor, and go on from it after a restart.', 'İmleci saklayın, yeniden başlayınca oradan sürdürün.'), code: "import { readFile, writeFile } from 'node:fs/promises';\n\nconst after = await readFile('cursor.txt', 'utf8').catch(() => undefined);\n\nconst subscription = wizmoni.events.subscribe({\n  bot: 'BOT_ID',\n  after,\n  onCursor: (cursor) => writeFile('cursor.txt', cursor),\n  on: {\n    'message.created': ({ conversation, message }) => console.log(conversation.channel, message.author, message.text),\n    'conversation.updated': ({ conversation }) => console.log(conversation.id, conversation.status),\n    'ticket.created': ({ ticket }) => console.log(`#${ticket.number}`, ticket.title),\n  },\n});\n\nprocess.once('SIGTERM', () => subscription.close());\nawait subscription.done;" },
  ],
};

export const serverParts = (): ServerPart[] => [
  { id: 'sessions', kind: 'server', channel: 'web', guide: 'bots/02-web-chat', icon: 'identity', name: say('Signed-in people', 'Giriş yapmış kişiler'), about: say('Your site vouches for who is writing, so the bot may talk about their own orders and plans.', 'Yazanın kim olduğuna siteniz kefil olur; bot da kişinin kendi siparişinden, planından söz edebilir.'), operations: SESSIONS, snippets: SNIPPETS.sessions },
  { id: 'ask', kind: 'server', channel: null, guide: 'bots/05-server', icon: 'help', name: say('Ask from your server', 'Sunucunuzdan sorun'), about: say('Use the bot’s answers in your own product: at once, or word by word.', 'Botun cevaplarını kendi ürününüzde kullanın: tek seferde ya da kelime kelime.'), operations: ASK, snippets: SNIPPETS.ask },
  { id: 'whatsapp', kind: 'server', channel: 'whatsapp', guide: 'bots/06-channels', icon: 'phone', name: say('WhatsApp', 'WhatsApp'), about: say('Send first, then let the bot talk.', 'İlk mesajı siz gönderin, konuşmayı bot sürdürsün.'), operations: WHATSAPP, snippets: SNIPPETS.whatsapp },
  { id: 'slack', kind: 'server', channel: 'slack', guide: 'bots/06-channels', icon: 'reply', name: say('Slack notices and tickets', 'Slack bildirimleri ve talepler'), about: say('Tell your team what happens, and let them take care of it where they already are.', 'Olan biteni ekibinize bildirin; zaten bulundukları yerde ilgilensinler.'), operations: [...SLACK, ...TICKETS], snippets: SNIPPETS.slack },
  { id: 'meet', kind: 'server', channel: 'meet', guide: 'bots/06-channels', icon: 'video', name: say('Google Meet', 'Google Meet'), about: say('Send the bot to a call and take its notes into your own system.', 'Botu toplantıya gönderin, notlarını kendi sisteminize alın.'), operations: MEET, snippets: SNIPPETS.meet },
  { id: 'conversations', kind: 'server', channel: null, guide: 'bots/05-server', icon: 'users', name: say('Conversations', 'Konuşmalar'), about: say('Read, answer, hand over, keep and delete what people talk about with the bot.', 'İnsanların botla konuştuklarını okuyun, cevaplayın, devredin, saklayın, silin.'), operations: CONVERSATIONS, snippets: [] },
  { id: 'events', kind: 'server', channel: null, guide: 'bots/05-server', icon: 'zap', name: say('Events', 'Olaylar'), about: say('Hear of every message, hand-off, ticket and meeting as it happens.', 'Her mesajı, devri, talebi ve toplantıyı olduğu anda duyun.'), operations: EVENTS, snippets: SNIPPETS.events },
];
