import base from './base.css';
import css from './pages.css';
import type { PageKind, Showing } from './protocol';

interface PageWords {
  menu: string[];
  heading: string;
  lead: string;
  button: string;
  ask: string;
  items: [string, string][];
  help: string;
  helpLead: string;
  article: { title: string; lead: string; parts: [string, string][] };
  app: { menu: string[]; title: string; cards: [string, string][]; rows: [string, string, string][] };
  open: string;
  close: string;
  person: (name: string) => string;
  signIn: string;
}

const EN: PageWords = {
  menu: ['Lamps', 'Desks', 'Chairs'],
  heading: 'Light for long evenings',
  lead: 'Lamps made by hand in small numbers, sent to your door within two days.',
  button: 'See the lamps',
  ask: 'Which one fits my desk?',
  items: [['Dune', '$89'], ['Halo', '$129'], ['Pebble', '$64']],
  help: 'Questions about an order?',
  helpLead: 'Ask here. The assistant knows your order, and the team steps in when it does not.',
  article: { title: 'Returns and refunds', lead: 'Changed your mind? Send it back within 30 days.', parts: [['How it works', 'Open your orders, choose the item and print the label. Drop the parcel off at any shop of the carrier; the refund follows within three days of its arrival.'], ['What it costs', 'The first return of an order is free. After that we keep $4.90 for the label. Broken items never cost you anything.'], ['Exchanges', 'Order the new item first, then return the old one. That way nobody else takes the last one while yours is on the road.']] },
  app: { menu: ['Overview', 'Orders', 'Customers', 'Settings'], title: 'Overview', cards: [['Orders today', '48'], ['On the way', '112'], ['Returns', '3']], rows: [['#1042', 'Wizard', 'On its way'], ['#1041', 'Jonas Weber', 'Delivered'], ['#1040', 'Elif Kaya', 'Packed'], ['#1039', 'Marie Laurent', 'Delivered']] },
  open: 'Open the chat',
  close: 'Close it',
  person: (name) => `Signed in as ${name}`,
  signIn: 'Sign in',
};

const TR: PageWords = {
  menu: ['Lambalar', 'Masalar', 'Sandalyeler'],
  heading: 'Uzun akşamlar için ışık',
  lead: 'Az sayıda, elde yapılan lambalar. İki gün içinde kapınızda.',
  button: 'Lambalara bak',
  ask: 'Masama hangisi uyar?',
  items: [['Kumul', '890 ₺'], ['Hale', '1.290 ₺'], ['Çakıl', '640 ₺']],
  help: 'Siparişinizle ilgili bir soru mu var?',
  helpLead: 'Buradan sorun. Asistan siparişinizi bilir; bilemediğinde ekip devreye girer.',
  article: { title: 'İade ve geri ödeme', lead: 'Fikriniz mi değişti? 30 gün içinde geri gönderin.', parts: [['Nasıl yapılır', 'Siparişlerinizi açın, ürünü seçin ve etiketi yazdırın. Paketi kargonun herhangi bir şubesine bırakın; bize ulaştıktan sonra üç gün içinde paranız iade edilir.'], ['Ücreti', 'Bir siparişin ilk iadesi ücretsizdir. Sonrakilerde etiket için 49 ₺ alırız. Kırık ürünlerden hiçbir zaman ücret alınmaz.'], ['Değişim', 'Önce yeni ürünü sipariş edin, sonra eskisini iade edin. Böylece sizinki yoldayken son ürünü başkası almaz.']] },
  app: { menu: ['Genel bakış', 'Siparişler', 'Müşteriler', 'Ayarlar'], title: 'Genel bakış', cards: [['Bugünkü sipariş', '48'], ['Yolda', '112'], ['İade', '3']], rows: [['#1042', 'Wizard', 'Yolda'], ['#1041', 'Jonas Weber', 'Teslim edildi'], ['#1040', 'Elif Kaya', 'Paketlendi'], ['#1039', 'Marie Laurent', 'Teslim edildi']] },
  open: 'Sohbeti aç',
  close: 'Kapat',
  person: (name) => `${name} olarak giriş yapıldı`,
  signIn: 'Giriş yap',
};

type Child = Node | string | null | false | undefined;

/** Makes an element of the simulator. Names starting with `on` are listeners. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | boolean | null | undefined | ((event: never) => void)> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (typeof value === 'function') element.addEventListener(name.slice(2).toLowerCase(), value as EventListener);
    else if (value !== null && value !== undefined && value !== false) element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

export function addStyle(id: string, text: string): void {
  if (document.getElementById(id)) return;
  const style = el('style', { id });
  style.textContent = text;
  document.head.append(style);
}

/** The colors and letters everything in the simulator is drawn with. */
export const addBase = (): void => addStyle('lab-base', base);

/** The colors and the language of everything around what is tried. */
export function setPage(mode: 'light' | 'dark', language: string): void {
  const { documentElement: page } = document;
  page.lang = language;
  page.dataset.page = mode;
  page.style.colorScheme = mode;
}

const lamp = (kind = '') => el('div', { class: `lamp ${kind}` }, el('i'));

function shop(words: PageWords): Node[] {
  return [
    el('section', { class: 'hero' }, el('div', {}, el('h1', {}, words.heading), el('p', {}, words.lead), el('button', { type: 'button', class: 'main' }, words.button), el('button', { type: 'button', 'data-wizmoni-ask': words.ask }, words.ask)), lamp('large')),
    el('section', { class: 'items' }, ...words.items.map(([name, price], index) => el('article', { class: `item-${index}` }, lamp(), el('h3', {}, name), el('span', {}, price)))),
  ];
}

function article(words: PageWords): Node[] {
  return [el('section', { class: 'text' }, el('h1', {}, words.article.title), el('p', { class: 'lead' }, words.article.lead), ...words.article.parts.flatMap(([title, text]) => [el('h2', {}, title), el('p', {}, text)]))];
}

function app(words: PageWords): Node[] {
  return [
    el('aside', {}, el('b', { class: 'logo' }, 'acme'), ...words.app.menu.map((item, index) => el('span', { class: index ? '' : 'on' }, item))),
    el('section', { class: 'board' }, el('h1', {}, words.app.title), el('div', { class: 'cards' }, ...words.app.cards.map(([name, value]) => el('div', {}, el('span', {}, name), el('b', {}, value)))), el('table', {}, ...words.app.rows.map((row) => el('tr', {}, ...row.map((cell) => el('td', {}, cell)))))),
  ];
}

/** The made-up page around what is tried. */
export class MadeUpPage {
  /** Where something that belongs inside a page stands. */
  readonly place = el('div', { class: 'here' });
  private readonly root = el('div', { class: 'made-up' });
  private drawn = '';

  constructor() {
    addBase();
    addStyle('made-up-page', css);
    document.body.prepend(this.root);
  }

  /** @param shape How much of the page the part takes: nothing, a place inside it, or all of it. */
  draw({ page, language, person }: Pick<Showing, 'page' | 'language' | 'person'>, shape: 'over' | 'inside' | 'all', signIn?: () => void): PageWords {
    const words = language.toLowerCase().startsWith('tr') ? TR : EN;
    setPage(page.mode, language);
    const key = JSON.stringify([page.kind, page.picture?.length ?? 0, language, shape, person]);
    if (key === this.drawn) return words;
    this.drawn = key;
    this.root.className = `made-up ${page.kind} ${shape}`;
    this.root.style.backgroundImage = page.kind === 'picture' && page.picture ? `url("${page.picture}")` : '';
    this.root.replaceChildren(...(shape === 'all' ? [] : this.around(page.kind, words, person ?? null, shape === 'inside', signIn)), this.place);
    return words;
  }

  end(): void {
    this.root.remove();
  }

  private around(kind: PageKind, words: PageWords, person: Showing['person'], isInside: boolean, signIn?: () => void): Node[] {
    if (kind === 'blank' || kind === 'picture') return [];
    if (kind === 'app') return app(words);
    const who = signIn ? el('button', { type: 'button', class: 'who', onclick: signIn }, person ? words.person(person.name) : words.signIn) : person ? el('span', { class: 'who' }, words.person(person.name)) : el('span', { class: 'basket' }, '2');
    const header = el('header', {}, el('b', { class: 'logo' }, 'acme'), el('nav', {}, ...words.menu.map((item) => el('span', {}, item))), who);
    const body = kind === 'help' ? article(words) : isInside ? [el('section', { class: 'help-text' }, el('h2', {}, words.help), el('p', {}, words.helpLead))] : shop(words);
    return [header, el('main', {}, ...body)];
  }
}
