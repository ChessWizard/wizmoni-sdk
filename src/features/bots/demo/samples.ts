import type { MeetingDetail, MeetingReport, Message, TicketInput } from '../../../core/api/types';

type Line = Pick<Message, 'role' | 'text'> & { author?: string };

export interface DeskWords {
  person: { id: string; name: string; email: string; phone: string };
  order: { title: string; lines: Line[] };
  invoice: { title: string; lines: Line[]; ticket: TicketInput; assignee: string; comment: string };
  meeting: { title: string; talk: [string, string][]; report: Omit<MeetingReport, 'writtenAt'>; items: Omit<MeetingDetail['items'][number], 'done'>[] };
}

const PERSON = { id: 'user-42', name: 'Wizard', email: 'wizard@example.com', phone: '31612345678' };

const EN: DeskWords = {
  person: PERSON,
  order: {
    title: 'Hi, is my order on its way?',
    lines: [
      { role: 'user', author: PERSON.name, text: 'Hi, is my order on its way?' },
      { role: 'assistant', text: 'Good morning Wizard! Order **#1042** left our warehouse at 09:45 and will be with you tomorrow before 18:00.' },
      { role: 'user', author: PERSON.name, text: 'Great, thank you!' },
    ],
  },
  invoice: {
    title: 'The invoice page is empty',
    lines: [
      { role: 'user', author: PERSON.name, text: 'The invoice page is empty since this morning.' },
      { role: 'assistant', text: 'I am sorry about that. I am bringing in someone from the team who can look into it.' },
    ],
    ticket: { title: 'The invoice page is empty', body: 'Since this morning, `/invoices` shows nothing for **three customers**.', priority: 'high', requester: { id: PERSON.id, name: PERSON.name, email: PERSON.email }, fields: [{ label: 'Plan', value: 'Team' }], labels: ['billing'], reference: 'case-7' },
    assignee: 'Mina',
    comment: 'I can see it too. The export of last night did not finish; I am running it again.',
  },
  meeting: {
    title: 'Weekly planning',
    talk: [
      ['Mina', 'Good morning! Let us start with the invoices.'],
      ['Wizard', 'Three customers wrote about an empty page. Can we tell them when it is fixed?'],
      ['Mina', 'The export runs again now. I will write to all three of them by Friday.'],
      ['Wizard', 'Good. And the new lamp goes online on Monday, as planned.'],
      ['Mina', 'Then we only need to know who takes the photos.'],
    ],
    report: {
      summary: 'The invoice export failed last night and is being run again. The new lamp goes online on Monday.',
      topics: [{ title: 'Empty invoice page', notes: ['Three customers are affected.', 'The export is being run again.'] }, { title: 'The new lamp', notes: ['Goes online on Monday, as planned.'] }],
      decisions: ['The new lamp goes online on Monday.'],
      openQuestions: ['Who takes the photos of the new lamp?'],
    },
    items: [
      { id: 'i_mail', text: 'Write to the three customers about the invoices', owner: 'Mina', due: 'Friday' },
      { id: 'i_photo', text: 'Find somebody for the photos', owner: 'Wizard', due: 'Thursday' },
    ],
  },
};

const TR: DeskWords = {
  person: PERSON,
  order: {
    title: 'Merhaba, siparişim yola çıktı mı?',
    lines: [
      { role: 'user', author: PERSON.name, text: 'Merhaba, siparişim yola çıktı mı?' },
      { role: 'assistant', text: 'Günaydın Wizard! **#1042** numaralı siparişin 09.45’te depomuzdan çıktı, yarın 18.00’den önce sende olacak.' },
      { role: 'user', author: PERSON.name, text: 'Harika, teşekkürler!' },
    ],
  },
  invoice: {
    title: 'Fatura sayfası boş',
    lines: [
      { role: 'user', author: PERSON.name, text: 'Fatura sayfası bu sabahtan beri boş.' },
      { role: 'assistant', text: 'Bunun için üzgünüm. Bakabilecek bir ekip arkadaşımı çağırıyorum.' },
    ],
    ticket: { title: 'Fatura sayfası boş', body: 'Bu sabahtan beri `/invoices` **üç müşteride** hiçbir şey göstermiyor.', priority: 'high', requester: { id: PERSON.id, name: PERSON.name, email: PERSON.email }, fields: [{ label: 'Plan', value: 'Takım' }], labels: ['fatura'], reference: 'case-7' },
    assignee: 'Mina',
    comment: 'Ben de görüyorum. Dün geceki aktarım yarım kalmış, yeniden çalıştırıyorum.',
  },
  meeting: {
    title: 'Haftalık planlama',
    talk: [
      ['Mina', 'Günaydın! Faturalarla başlayalım.'],
      ['Wizard', 'Üç müşteri boş sayfa için yazdı. Düzelince haber verebilir miyiz?'],
      ['Mina', 'Aktarım şimdi yeniden çalışıyor. Cumaya kadar üçüne de yazarım.'],
      ['Wizard', 'Güzel. Yeni lamba da planlandığı gibi pazartesi yayında.'],
      ['Mina', 'Geriye fotoğrafları kimin çekeceği kalıyor.'],
    ],
    report: {
      summary: 'Fatura aktarımı dün gece yarım kaldı ve yeniden çalıştırılıyor. Yeni lamba pazartesi yayına giriyor.',
      topics: [{ title: 'Boş fatura sayfası', notes: ['Üç müşteri etkilendi.', 'Aktarım yeniden çalışıyor.'] }, { title: 'Yeni lamba', notes: ['Planlandığı gibi pazartesi yayında.'] }],
      decisions: ['Yeni lamba pazartesi yayına giriyor.'],
      openQuestions: ['Yeni lambanın fotoğraflarını kim çekecek?'],
    },
    items: [
      { id: 'i_mail', text: 'Üç müşteriye faturalar hakkında yaz', owner: 'Mina', due: 'Cuma' },
      { id: 'i_photo', text: 'Fotoğraflar için birini bul', owner: 'Wizard', due: 'Perşembe' },
    ],
  },
};

export const deskWords = (language: string): DeskWords => (language.toLowerCase().startsWith('tr') ? TR : EN);
