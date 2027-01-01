import { el } from '../../../core/lab/pages';
import type { LabCheck } from '../../../core/lab/run';
import type { Watch } from '../../../core/lab/watch';
import type { Face, HeadlessPart, WidgetPart } from '../../../core/manifest';
import { say } from '../../../core/manifest';
import { demoWords } from '../demo/answers';
import type { WizmoniChatElement } from '../widget/element';
import type { ChatSettings } from '../widget/settings';
import { hexOf, resolveColor, rgbOf } from '../widget/theme/colors';
import { mayFocus } from '../widget/view/dom';
import type { Pair } from './measure';
import { hardToRead } from './measure';
import { cdn, onDevice, valueOf, withoutModules } from './page-view';
import { partChecks, placeChecks } from './place-checks';
import { NOW_MS, ask, inChapter, isDrawn, must, patienceOf, samples, saidBy, serverFor, talk, until, wait, withChat } from './trial';

const isEmbedded = (layout: string) => layout === 'inline' || layout === 'page';

const PAIRS: Pair[] = [
  { what: 'text', text: 'text', behind: 'background' },
  { what: 'quiet text', text: 'muted', behind: 'background' },
  { what: 'bot', text: 'bot-text', behind: 'bot-bubble' },
  { what: 'person', text: 'user-text', behind: 'user-bubble' },
  { what: 'team', text: 'team-text', behind: 'team-bubble' },
  { what: 'header', text: 'header-text', behind: 'header' },
  { what: 'accent', text: 'accent-text', behind: 'accent' },
  { what: 'link', text: 'link', behind: 'background' },
].map((pair) => ({ ...pair, least: 4.5 }));

/** A conversation to look at, for whoever watches. */
async function filled(watch: Watch, chat: WizmoniChatElement): Promise<void> {
  if (!watch.isOn) return;
  chat.ask(samples(watch).site);
  await until('The answer', () => saidBy(chat, 'assistant').length);
}

const AT_ONCE = { thinkMs: 0, wordMs: 0 };

export function versionChecks(parts: readonly WidgetPart[], version: string): LabCheck[] {
  const check = inChapter({ name: say('This version', 'Bu sürüm'), about: say('Its files belong together, and the chat knows everything the editor offers.', 'Dosyaları birbirine ait ve sohbet, editörün sunduğu her şeyi tanıyor.') });
  return [
    check(say('The script and the simulator belong together', 'Betik ve simülatör aynı sürümden'), say('Both files say which version they are.', 'İki dosya da hangi sürüm olduğunu söylüyor.'), async (watch) => {
      const { VERSION } = cdn();
      watch.tell('Wizmoni.VERSION');
      await watch.look(0.5);
      watch.gave(VERSION);
      must(VERSION === version, `The script is ${VERSION}, the simulator ${version}.`);
      await watch.look();
      return VERSION;
    }),
    ...parts.map(({ options, theme, use }) =>
      check(say('Knows every option of its editor', 'Editördeki her seçeneği tanıyor'), say('Every option and every color of the editor is looked up in the chat.', 'Editördeki her seçenek ve her renk sohbette tek tek aranıyor.'), async (watch) => {
        const Element = customElements.get(use.tag) as (typeof WizmoniChatElement & CustomElementConstructor) | undefined;
        must(Element, `<${use.tag}> is not defined.`);
        const known = new Set(Element.observedAttributes);
        watch.tell(`customElements.get('${use.tag}').observedAttributes`);
        await watch.look(0.5);
        watch.gave([...known].join(', '));
        const missing = [...options.map((option) => option.attribute), ...theme.tokens.map((token) => `${theme.prefix}${token.variable.replace(/^--(?:wz-)?/, '')}`)].filter((name): name is string => Boolean(name) && !known.has(name as string));
        must(!missing.length, `unknown: ${missing.join(', ')}`);
        const { THEME_TOKENS, PRESET_NAMES } = cdn();
        must(THEME_TOKENS.length === theme.tokens.length && PRESET_NAMES.length === theme.presets.length, 'The editor and the script do not have the same themes.');
        await watch.look(1.6);
        return String(options.length + theme.tokens.length);
      }),
    ),
  ];
}

function layoutChecks(part: WidgetPart): LabCheck[] {
  const check = inChapter({ name: say('Layouts', 'Yerleşimler'), about: say('The chat can stand on a page in several ways. Each of them has to open, be seen and close again.', 'Sohbet bir sayfada farklı biçimlerde durabiliyor. Her biri açılmalı, görünmeli ve yeniden kapanmalı.') });
  const choices = part.options.find((option) => option.name === 'layout')?.choices ?? [];
  return [
    ...choices.map(({ value, label, hint }) =>
      check(isEmbedded(value) ? { en: `${label.en}: shows itself`, tr: `${label.tr}: görünüyor` } : { en: `${label.en}: opens and closes`, tr: `${label.tr}: açılıp kapanıyor` }, hint, (watch) =>
        withChat(watch, { layout: value as ChatSettings['layout'] }, async ({ chat, root, part: named, isSeen, events }) => {
          const panel = named('panel');
          must(panel, 'There is no window.');
          if (isEmbedded(value)) {
            must(isSeen(panel), 'It does not show.');
            return watch.look();
          }
          must(!chat.isOpen, 'It was open from the start.');
          await watch.press(root.querySelector('.opener'));
          chat.open();
          await until('The window', () => chat.isOpen && isSeen(panel) && events.open);
          const { offsetWidth: width, offsetHeight: height } = panel;
          must(!isDrawn() || (width > 200 && height > 100), `The window is ${width} × ${height}.`);
          await watch.look(1.2);
          await watch.press(named('close-button'));
          chat.close();
          await until('The end of it', () => !chat.isOpen && !isSeen(panel) && events.close);
        }),
      ),
    ),
    check(say('Can still be used when its layout changes', 'Yerleşimi değişince de kullanılabiliyor'), say('One and the same chat goes from a corner into the page, to the side, over the whole page and to its middle.', 'Aynı sohbet köşeden sayfanın içine, kenara, bütün sayfaya ve ortaya geçiyor.'), (watch) =>
      withChat(watch, { layout: 'bubble' }, async ({ chat, part: named, isSeen }) => {
        for (const [layout, isInside] of [['inline', true], ['sidebar', false], ['page', true], ['popup', false]] as const) {
          const place = watch.stage(layout === 'page' ? 'all' : isInside ? 'inside' : 'over');
          if (place) (isInside ? place : document.body).append(chat);
          chat.configure({ layout });
          await until(`The chat as ${layout}`, () => chat.isOpen === isInside && isSeen(named('panel')) === isInside);
          await watch.look(0.9);
        }
      }),
    ),
  ];
}

function themeChecks(part: WidgetPart): LabCheck[] {
  const check = inChapter({ name: say('Themes and colors', 'Temalar ve renkler'), about: say('Every theme on a light and on a dark page. For each kind of text it is measured whether it stands out enough to be read.', 'Her tema açık ve koyu sayfada. Her yazının okunacak kadar belirgin olup olmadığı ölçülüyor.') });
  const measured = say('Shown on a light page, then on a dark one, while the contrast of eight kinds of text is measured.', 'Önce açık, sonra koyu sayfada gösterilirken sekiz tür yazının kontrastı ölçülüyor.');
  return [
    ...part.theme.presets.map(({ value, label }) =>
      check({ en: `Theme ${label.en}: can be read in light and dark`, tr: `${label.tr} teması: açıkta ve koyuda okunuyor` }, measured, async (watch) => {
        const poor: string[] = [];
        for (const mode of ['light', 'dark'] as const) {
          const found = await withChat(watch, { preset: value as ChatSettings['preset'], mode, open: true }, async ({ chat, frame }) => {
            must(frame.dataset.preset === value, `The chat shows ${frame.dataset.preset ?? 'nothing'}.`);
            await filled(watch, chat);
            return hardToRead(frame, PAIRS);
          }, { demo: AT_ONCE, look: 0.8 });
          poor.push(...(found ?? []).map((pair) => `${mode} ${pair}`));
        }
        must(!poor.length, `too little contrast: ${poor.join(', ')}`);
      }),
    ),
    check(say('Shows what is set in the editor', 'Editörde ayarlananı gösteriyor'), say('A title, a starter question, a button with words, a color, a line of CSS and a footer of your own.', 'Kendi başlığınız, başlangıç sorunuz, yazılı düğmeniz, renginiz, CSS’iniz ve alt yazınız.'), (watch) =>
      withChat(watch, { title: 'Lab title', subtitle: 'Lab subtitle', starters: ['Lab starter'], accent: '#0f766e', css: '[part~="panel"] { outline: 3px solid rgb(1, 2, 3); }', launcher: 'pill', launcherLabel: 'Lab button', privacyUrl: 'https://example.com/privacy', open: true }, async ({ chat, words, part: named, root }) => {
        chat.append(Object.assign(el('b', { slot: 'footer' }), { textContent: 'Lab footer' }));
        for (const text of ['Lab title', 'Lab subtitle', 'Lab starter', 'Lab button']) await until(`“${text}”`, () => words().includes(text));
        must(root.querySelector('slot[name="footer"]'), 'There is no place for a footer.');
        must(!isDrawn() || getComputedStyle(named('panel') as HTMLElement).outlineColor.replace(/\s/g, '').includes('(1,2,3'), 'Its own CSS does nothing.');
        await watch.look();
        chat.configure({ title: 'Lab other' });
        await until('A change while it is open', () => words().includes('Lab other'));
      }),
    ),
    check(say('Takes the colors of the page, and one each for light and dark', 'Sayfanın renklerini, açık ve koyu için de ayrı renk alıyor'), say('Green on the light page, yellow on the dark one, and then the color the page itself uses.', 'Açık sayfada yeşil, koyu sayfada sarı, sonra da sayfanın kendi kullandığı renk.'), async (watch) => {
      const { style } = document.documentElement;
      style.setProperty('--accent', '#fde047');
      try {
        for (const [mode, accent, wanted] of [
          ['light', 'light-dark(#0f766e, #fbbf24)', '#0F766E'],
          ['dark', 'light-dark(#0f766e, #fbbf24)', '#FBBF24'],
          ['light', 'var(--accent)', '#FDE047'],
        ] as const) {
          await withChat(watch, { accent, mode, open: true }, async ({ chat, frame }) => {
            const shown = isDrawn() ? resolveColor('var(--accent)', frame) : rgbOf(wanted);
            must(shown && hexOf(shown) === wanted, `${accent}, ${mode}: ${shown ? hexOf(shown) : 'no color'}`);
            const poor = hardToRead(frame, PAIRS);
            must(!poor?.length, `${accent}, ${mode}, too little contrast: ${poor?.join(', ') ?? ''}`);
            await filled(watch, chat);
          }, { demo: AT_ONCE });
        }
      } finally {
        style.removeProperty('--accent');
      }
    }),
  ];
}

function talkChecks(): LabCheck[] {
  const check = inChapter({ name: say('The conversation', 'Konuşma'), about: say('Somebody writes and gets an answer. The team steps in, the page is loaded again, the connection breaks.', 'Biri yazıyor ve cevap alıyor. Ekip devreye giriyor, sayfa yenileniyor, bağlantı kopuyor.') });
  return [
    check(say('An answer grows word by word', 'Cevap kelime kelime geliyor'), say('The question is written and sent. The answer has to appear while the bot is still writing it.', 'Soru yazılıp gönderiliyor. Cevap, bot onu yazarken ekranda belirmeli.'), (watch) =>
      withChat(watch, { open: true }, async (trial) => {
        const { client } = trial.chat;
        const seen = new Set<string>();
        const stop = client?.subscribe(() => client.getState().items.filter((item) => item.state === 'writing').forEach((item) => seen.add(item.text)));
        const answer = await talk(trial);
        stop?.();
        must(seen.size > 3, `It came in ${seen.size} pieces.`);
        must(trial.events.message?.length === 1, 'The page was not told.');
        await until('The answer on the screen', () => trial.part('bot-message') && trial.words().includes(answer.replace(/[*#]/g, '').slice(0, 4)));
        return String(seen.size);
      }, watch.isOn ? {} : { demo: { wordMs: 1 } }),
    ),
    check(say('Hands over to the team, and shows what they write', 'Ekibe devrediyor, yazdıklarını gösteriyor'), say('The visitor asks for a person. Mina from the team answers, and her words appear in the same chat.', 'Ziyaretçi bir insan istiyor. Ekipten Mina cevaplıyor, yazdığı aynı sohbette görünüyor.'), (watch) =>
      withChat(watch, { open: true }, async (trial) => {
        const { chat, demo, words } = trial;
        if (watch.isOn) await ask(trial, samples(watch).person);
        else {
          await talk(trial);
          await chat.client?.askForPerson();
        }
        await until('The hand-off', () => chat.client?.getState().conversation?.status === 'handoff', patienceOf(watch));
        await until('The end of the answer', () => !chat.client?.getState().items.some((item) => item.state === 'writing'), patienceOf(watch));
        await watch.look();
        const { person } = demoWords(watch.tongue);
        demo.writeAsTeam(person);
        await until('The words of the team', () => words().includes(person));
      }, { look: 1.2 }),
    ),
    check(say('Goes on after the page was loaded again', 'Sayfa yenilenince kaldığı yerden sürüyor'), say('A question is asked, then the page is loaded again: the conversation has to be there, as it was.', 'Bir soru soruluyor, sonra sayfa yenileniyor: konuşma olduğu gibi yerinde olmalı.'), async (watch) => {
      const demo = serverFor(watch);
      const text = samples(watch).site;
      await withChat(watch, { open: true, remember: true }, (trial) => talk(trial, text), { demo });
      await withChat(watch, { open: true, remember: true }, async ({ chat }) => {
        try {
          void chat.client?.load();
          await until('The earlier conversation', () => saidBy(chat, 'user').some((item) => item.text === text));
          await watch.look();
        } finally {
          await chat.client?.signOut();
        }
      }, { demo, look: 0 });
    }),
    check(say('Comes back when the connection breaks', 'Bağlantı kopunca geri geliyor'), say('The line is cut while a question is on its way. When it is back, the question goes out once and is answered.', 'Bir soru yoldayken hat kesiliyor. Hat dönünce soru bir kez gidiyor ve cevaplanıyor.'), (watch) =>
      withChat(watch, { open: true }, async (trial) => {
        const { chat } = trial;
        chat.ask(samples(watch).whatsapp);
        await until('The first answer', () => saidBy(chat, 'assistant').length, patienceOf(watch));
        await watch.look(0.5);
        trial.breakLine(true);
        await ask(trial, samples(watch).site);
        await until('A sign of waiting', () => chat.client?.getState().activity === 'waiting');
        await watch.look(1.6);
        trial.breakLine(false);
        window.dispatchEvent(new Event('online'));
        await until('The answer', () => saidBy(chat, 'assistant').length === 2, patienceOf(watch));
        must(saidBy(chat, 'user').length === 2, 'Something was sent twice.');
      }),
    ),
  ];
}

function peopleChecks(): LabCheck[] {
  const check = inChapter({ name: say('People and access', 'Kişiler ve erişim'), about: say('Whom the chat knows, whether everybody can use it, and with whom it speaks.', 'Sohbet kimi tanıyor, herkes kullanabiliyor mu ve kiminle bağlantı kuruyor?') });
  return [
    check(say('Knows people your site has signed in', 'Sitenizde giriş yapanı tanıyor'), say('Your site signs somebody in, and later signs them out again.', 'Siteniz birinin girişini yapıyor, sonra çıkışını.'), async (watch) => {
      const demo = serverFor(watch);
      let pass: { token: string; expiresAt: string } | null = demo.openSession({ id: 'user-42', name: 'Wizard' });
      await withChat(watch, { open: true, getSession: () => pass }, async ({ chat }) => {
        await until('The person', () => chat.client?.getState().signedIn);
        await filled(watch, chat);
        await watch.look();
        pass = null;
        await chat.client?.identityChanged();
        await until('The end of it', () => chat.client?.getState().phase === 'ready' && !chat.client.getState().signedIn);
      }, { demo });
    }),
    check(say('Works with the keyboard and a screen reader', 'Klavyeyle ve ekran okuyucuyla kullanılıyor'), say('It is opened, the cursor goes to the field, and Escape closes it. Every button has to have a name.', 'Açılıyor, imleç yazma alanına gidiyor, Esc ile kapanıyor. Her düğmenin bir adı olmalı.'), (watch) =>
      withChat(watch, { layout: 'bubble' }, async ({ chat, root, part: named, field, isSeen }) => {
        const launcher = root.querySelector<HTMLButtonElement>('button.launcher');
        must(launcher?.getAttribute('aria-label') || launcher?.textContent, 'The button has no name.');
        window.focus();
        await wait(2 * NOW_MS);
        chat.open();
        if (mayFocus()) await until('The cursor in the field', () => root.activeElement === field);
        must(field.getAttribute('aria-label'), 'The field has no name.');
        must(named('panel')?.getAttribute('aria-label'), 'The window has no name.');
        await watch.look();
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true, cancelable: true }));
        await until('Closing with Escape', () => !chat.isOpen);
        const unnamed = [...root.querySelectorAll('button')].filter((button) => isSeen(button) && !button.getAttribute('aria-label') && !button.textContent?.trim());
        must(!unnamed.length, `Buttons without a name: ${unnamed.map((button) => button.className).join(', ')}`);
      }),
    ),
    check(say('Speaks with nobody else', 'Başka hiçbir yere bağlanmıyor'), say('While a question is answered, every connection the page makes is written down. There must be none to anybody but your wizmoni.', 'Bir soru cevaplanırken sayfanın kurduğu her bağlantı not ediliyor. Sizin wizmoninizden başka kimseye gitmemeli.'), async (watch) => {
      const real = window.fetch.bind(window);
      const asked: string[] = [];
      window.fetch = (input) => {
        asked.push(input instanceof Request ? input.url : String(input));
        return Promise.reject(new TypeError('The simulator lets nothing through.'));
      };
      try {
        await withChat(watch, { open: true }, async (trial) => void (await talk(trial)));
      } finally {
        window.fetch = real;
      }
      const loaded = (performance.getEntriesByType?.('resource') ?? []).map((entry) => entry.name).filter((address) => /^https?:/.test(address));
      must(!asked.length && !loaded.length, `asked: ${[...asked, ...loaded].join(', ')}`);
    }),
  ];
}

function languageChecks(part: WidgetPart): LabCheck[] {
  const check = inChapter({ name: say('Languages', 'Diller'), about: say('The words of the chat itself: none may be missing, and Arabic has to run from right to left.', 'Sohbetin kendi yazıları: hiçbiri eksik olmamalı, Arapça sağdan sola akmalı.') });
  return part.texts.languages.map(({ code, name, texts }) =>
    check({ en: `Speaks ${name}`, tr: `${name} konuşuyor` }, undefined, (watch) =>
      withChat(watch, { locale: code, open: true }, async ({ field, frame }) => {
        await until(texts.write ?? code, () => field.placeholder === texts.write);
        must(Object.values(texts).every(Boolean), 'A text is empty.');
        must(frame.getAttribute('dir') === (code === 'ar' ? 'rtl' : 'ltr'), 'It runs in the wrong direction.');
        await watch.look(0.6);
      }),
    ),
  );
}

export const chatChecks = (part: WidgetPart): LabCheck[] => [...layoutChecks(part), ...themeChecks(part), ...placeChecks(), ...partChecks(part), ...talkChecks(), ...peopleChecks(), ...languageChecks(part)];

const PRICE = say('What does it cost?', 'Fiyatlar ne kadar?');
const PLANS = say('There are two plans', 'İki plan var');

async function tryFace(watch: Watch, { use }: HeadlessPart, { files, place }: Face): Promise<void> {
  const demo = serverFor(watch);
  const root = el('div');
  const style = el('style');
  const stage = watch.stage(place === 'page' ? 'all' : 'inside');
  if (stage) {
    stage.classList.add('own');
    style.textContent = onDevice(files.css, 'light');
    document.head.append(style);
  }
  (stage ?? document.body).append(root);
  const mount = valueOf(`(() => {\n${withoutModules(files.code)}\nreturn ${use.mount};\n})()`) as (root: HTMLElement, options: object) => () => void;
  const leave = mount(root, { ...demo.setup, locale: watch.tongue });
  try {
    const field = await until('The field', () => root.querySelector<HTMLInputElement | HTMLTextAreaElement>('.own-chat-field'));
    await watch.write(field, PRICE[watch.tongue]);
    field.form?.requestSubmit();
    await until('The answer', () => root.textContent?.includes(PLANS[watch.tongue]), patienceOf(watch));
    await watch.look(1.6);
  } finally {
    leave();
    root.remove();
    style.remove();
    stage?.classList.remove('own');
  }
  must(!root.children.length, 'It leaves something behind.');
}

export function faceChecks(part: HeadlessPart): LabCheck[] {
  const check = inChapter({ name: part.name, about: part.about });
  return part.faces.map((face) => check(face.name, face.about, (watch) => tryFace(watch, part, face)));
}
