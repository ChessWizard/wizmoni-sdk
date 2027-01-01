export interface LabWords {
  phone: { title: (name: string) => string; trial: string; writing: string; write: (name: string) => string; send: string; empty: string; share: string; document: string; noPicture: string; delivery: { sent: string; delivered: string; read: string; failed: string } };
  slack: { title: string; room: string; empty: string; take: string; resolve: string; reopen: string; reply: string; edited: string; status: Record<string, string>; from: string; assignee: string; taken: string };
  meet: { title: string; empty: string; status: Record<string, string>; listening: string; notes: string; decisions: string; questions: string; items: string; writing: string; leave: string };
  inbox: { title: string; empty: string; status: Record<string, string>; events: Record<string, string>; write: (name: string) => string; deleted: string };
  ask: { title: string; empty: string; you: string; handedOff: string; activity: Record<string, string> };
  events: { title: string; empty: string; makes: string; happen: [string, string][] };
  sample: { whatsapp: string; person: string; site: string; ticket: string };
  signedIn: string;
}

const EN: LabWords = {
  phone: { title: (name) => `The phone of ${name || 'the person'}`, trial: 'Trial, nothing is sent', writing: 'typing…', write: (name) => `Write as ${name || 'the person'}`, send: 'Send', empty: 'Send something: it appears here the way the person sees it.', share: 'Send location', document: 'Document', noPicture: 'This picture could not be loaded', delivery: { sent: 'Sent', delivered: 'Delivered', read: 'Read', failed: 'Not delivered' } },
  slack: { title: 'The channel of your team', room: 'support', empty: 'Post a notice or open a ticket: it appears here.', take: 'Take it', resolve: 'Resolve', reopen: 'Open again', reply: 'Answer as Mina', edited: 'edited', status: { open: 'Open', in_progress: 'Being worked on', resolved: 'Resolved' }, from: 'From', assignee: 'With', taken: 'took it' },
  meet: { title: 'The call', empty: 'Send the bot to a call: you can watch it listen.', status: { scheduled: 'Planned', joining: 'Joining', waiting: 'Waiting to be let in', in_call: 'In the call', ended: 'Over', failed: 'Failed' }, listening: 'Listening…', notes: 'Notes', decisions: 'Decisions', questions: 'Open questions', items: 'To do', writing: 'The notes are being written…', leave: 'End the call' },
  inbox: { title: 'Conversations', empty: 'There is no conversation.', status: { open: 'With the bot', handoff: 'With the team', closed: 'Ended' }, events: { greeting: '', handoff: 'Handed over to the team', reopened: 'Back with the bot', closed: 'Ended', undelivered: 'Not delivered', other: '' }, write: (name) => `Write as ${name || 'the person'}`, deleted: 'Deleted' },
  ask: { title: 'What your server gets', empty: 'Ask something: the answer appears here as it is written.', you: 'Question', handedOff: 'The bot left this to a person', activity: { thinking: 'Thinking…', reading: 'Looking something up…' } },
  events: { title: 'What happens', empty: 'Start listening, then let something happen.', makes: 'Let something happen', happen: [['whatsapp', 'Someone writes on WhatsApp'], ['person', 'Someone asks for a person'], ['ticket', 'Mina answers a ticket'], ['resolve', 'Mina resolves it'], ['meeting', 'The bot joins a call']] },
  sample: { whatsapp: 'Where is my order?', person: 'I would like to talk to a person', site: 'How do I return something?', ticket: 'The export is done, the invoices are back.' },
  signedIn: 'Signed in',
};

const TR: LabWords = {
  phone: { title: (name) => `Kişinin telefonu${name ? ` · ${name}` : ''}`, trial: 'Deneme, bir şey gönderilmez', writing: 'yazıyor…', write: (name) => `${name || 'Kişi'} olarak yazın`, send: 'Gönder', empty: 'Bir şey gönderin: kişinin gördüğü hâliyle burada görünür.', share: 'Konum gönder', document: 'Belge', noPicture: 'Bu görsel yüklenemedi', delivery: { sent: 'Gönderildi', delivered: 'İletildi', read: 'Okundu', failed: 'İletilemedi' } },
  slack: { title: 'Ekibinizin kanalı', room: 'destek', empty: 'Bildirim gönderin ya da talep açın: burada görünür.', take: 'Üstlen', resolve: 'Çözüldü', reopen: 'Yeniden aç', reply: 'Mina olarak cevaplayın', edited: 'düzenlendi', status: { open: 'Açık', in_progress: 'Üzerinde çalışılıyor', resolved: 'Çözüldü' }, from: 'Talep eden', assignee: 'Üstlenen', taken: 'üstlendi' },
  meet: { title: 'Toplantı', empty: 'Botu bir toplantıya gönderin: dinleyişini izleyin.', status: { scheduled: 'Planlandı', joining: 'Katılıyor', waiting: 'İçeri alınmayı bekliyor', in_call: 'Toplantıda', ended: 'Bitti', failed: 'Başarısız' }, listening: 'Dinliyor…', notes: 'Notlar', decisions: 'Kararlar', questions: 'Açık sorular', items: 'Yapılacaklar', writing: 'Notlar yazılıyor…', leave: 'Toplantıyı bitir' },
  inbox: { title: 'Konuşmalar', empty: 'Konuşma yok.', status: { open: 'Botta', handoff: 'Ekipte', closed: 'Bitti' }, events: { greeting: '', handoff: 'Ekibe devredildi', reopened: 'Yeniden botta', closed: 'Bitti', undelivered: 'Ulaşmadı', other: '' }, write: (name) => `${name || 'Kişi'} olarak yazın`, deleted: 'Silindi' },
  ask: { title: 'Sunucunuzun aldığı', empty: 'Bir şey sorun: cevap yazılırken burada görünür.', you: 'Soru', handedOff: 'Bot bunu bir insana bıraktı', activity: { thinking: 'Düşünüyor…', reading: 'Bir şeye bakıyor…' } },
  events: { title: 'Olanlar', empty: 'Dinlemeyi başlatın, sonra bir şey olmasını sağlayın.', makes: 'Bir şey olsun', happen: [['whatsapp', 'Biri WhatsApp’tan yazsın'], ['person', 'Biri insan istesin'], ['ticket', 'Mina talebi cevaplasın'], ['resolve', 'Mina talebi çözsün'], ['meeting', 'Bot bir toplantıya katılsın']] },
  sample: { whatsapp: 'Siparişim nerede?', person: 'Bir insanla görüşmek istiyorum', site: 'İade nasıl yapılır?', ticket: 'Aktarım bitti, faturalar geri geldi.' },
  signedIn: 'Giriş yapıldı',
};

export const labWords = (language: string): LabWords => (language.toLowerCase().startsWith('tr') ? TR : EN);
