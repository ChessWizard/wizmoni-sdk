import type { LabCheck } from '../../../core/lab/run';
import type { WidgetPart } from '../../../core/manifest';
import { say } from '../../../core/manifest';
import type { ChatSettings } from '../widget/settings';
import type { Trial } from './trial';
import { inChapter, isDrawn, isPhone, must, until, wait, withChat } from './trial';

const near = (one: number, other: number) => Math.abs(one - other) < 3;
const GIF = 'data:image/gif;base64,R0lGODlhAgACAPAAAP8AAAAA/yH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAAAgACAAACAoRRACH5BAAKAAAALAAAAAACAAIAAAICjFMAOw==';
const SVG = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" width="64" height="64"><rect width="8" height="8" rx="2" fill="#0f766e"/></svg>')}`;
const MARK = 'wizmoni:demo:opened';
/** The window has come to rest. */
const SETTLED_MS = 700;

const opener = ({ root }: Trial) => root.querySelector('.opener') as HTMLElement;
const settled = () => wait(isDrawn() ? SETTLED_MS : 0);

function isUnselectable(element: HTMLElement): boolean {
  const style = getComputedStyle(element);
  return [style.getPropertyValue('user-select'), style.getPropertyValue('-webkit-user-select')].includes('none');
}

const place = inChapter({ name: say('Place and dragging', 'Yer ve sürükleme'), about: say('The chat stands where you put it, and goes along when a visitor pulls it.', 'Sohbet sizin koyduğunuz yerde duruyor, ziyaretçi çekince onunla gidiyor.') });

export const placeChecks = (): LabCheck[] => [
  place(say('Starts at the place you gave it', 'Verdiğiniz yerde başlıyor'), say('Top left, on the left further down, and at the right side: it has to start exactly there.', 'Sol üst, solda biraz aşağı ve sağ kenar: tam verilen yerde başlamalı.'), async (watch) => {
    for (const [x, y] of [[0, 0], [25, 60], [100, 40]] as const) {
      await withChat(watch, { position: `${x}% ${y}%` }, async (trial) => {
        const dock = trial.root.querySelector('.dock') as HTMLElement;
        must(dock.hasAttribute('data-placed'), `It does not go to ${x}% ${y}%.`);
        if (!isDrawn()) return;
        const button = opener(trial);
        const wanted = 12 + (x / 100) * (document.documentElement.clientWidth - 24 - button.offsetWidth);
        await until(`The button at ${x}% ${y}%`, () => near(button.getBoundingClientRect().left, wanted));
        await watch.press(button);
      }, { look: 0.3 });
    }
  }),
  place(say('Visitors drag it, and it is still there on the next page', 'Ziyaretçi sürüklüyor, sonraki sayfada da yerinde duruyor'), say('The button is pulled to another place and the page is loaded again: it has to be where it was left.', 'Düğme başka bir yere çekiliyor, sonra sayfa yeniden yükleniyor: bırakıldığı yerde olmalı.'), async (watch) => {
    const look = { draggable: true, rememberPlace: 'always', corner: 'bottom-right' } as const;
    const left = (trial: Trial) => opener(trial).getBoundingClientRect().left;
    let stayed = 0;
    try {
      await withChat(watch, look, async (trial) => {
        await watch.pull(opener(trial), watch.isOn ? -420 : -180, watch.isOn ? -260 : -120);
        const [move] = await until('The word that it moved', () => trial.events.move as { part: string; position: string }[] | undefined);
        must(move?.part === 'button' && /^[\d.]+% [\d.]+%$/.test(move.position), 'The page does not hear where it went.');
        must(!trial.chat.isOpen, 'Dragging opened it.');
        await settled();
        stayed = left(trial);
      });
      await withChat(watch, look, async (trial) => {
        await until('The place it was left at', () => near(left(trial), stayed));
        await watch.press(opener(trial));
      });
    } finally {
      window.localStorage.removeItem('wizmoni:demo:spot');
    }
  }),
  place(say('Goes to the side or the corner when it is let go', 'Bırakılınca kenara ya da köşeye gidiyor'), say('It is let go somewhere and settles by itself: at the left or right, at the nearest side, in the nearest corner.', 'Herhangi bir yerde bırakılıyor ve kendiliğinden yerleşiyor: sağa ya da sola, en yakın kenara, en yakın köşeye.'), async (watch) => {
    for (const [snap, fits] of [['side', /^(?:0|100)% /], ['edge', /(?:^(?:0|100)% | (?:0|100)%$)/], ['corner', /^(?:0|100)% (?:0|100)%$/]] as const) {
      await withChat(watch, { draggable: true, rememberPlace: 'never', snap }, async (trial) => {
        await watch.pull(opener(trial), watch.isOn ? -240 : -60, watch.isOn ? -210 : -90);
        const [move] = await until('The word that it moved', () => trial.events.move as { position: string }[] | undefined);
        must(move && fits.test(move.position), `${snap}: it went to ${move?.position ?? 'nowhere'}.`);
      });
    }
  }),
  place(say('Its window can be dragged, pulled larger and put back', 'Penceresi sürükleniyor, büyüyor, eski haline dönüyor'), say('The window is pulled by its header, then by its free corner. A double click puts it back each time.', 'Pencere önce başlığından, sonra boştaki köşesinden çekiliyor. Her seferinde çift tıklayınca eski haline dönüyor.'), (watch) =>
    withChat(watch, { draggable: true, resizable: true, open: true, rememberPlace: 'never' }, async ({ chat, events, frame, part: named, isSeen }) => {
      const [header, grip] = [named('header'), named('grip')];
      const twice = (handle: HTMLElement) => handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      chat.open();
      await until('The window', () => isSeen(named('panel')));
      if (!header || !grip || grip.hidden) return void must(isPhone(), 'There is no corner to pull.');
      await settled();
      must(!isDrawn() || isUnselectable(header), 'Dragging it would select the words in its header.');
      await watch.pull(header, watch.isOn ? -190 : -60, watch.isOn ? 40 : 20);
      const moves = await until('The word that the window moved', () => events.move as { part: string; position: string | null }[] | undefined);
      must(moves[0]?.part === 'window' && moves[0].position, 'The page does not hear where the window went.');
      await watch.look(0.5);
      await watch.press(header);
      twice(header);
      must(moves.at(-1)?.position === null, 'It does not go back to its place.');
      await settled();
      const before = named('panel')?.offsetWidth ?? 0;
      const far = watch.isOn ? 170 : 60;
      await watch.pull(grip, (grip.dataset.at ?? '').includes('left') ? -far : far, 0);
      must(frame.hasAttribute('data-sized'), 'It does not change its size.');
      if (isDrawn()) await until('The larger window', () => (named('panel')?.offsetWidth ?? 0) > before);
      await watch.look(0.5);
      await watch.press(grip);
      twice(grip);
      must(!frame.hasAttribute('data-sized'), 'It does not go back to its size.');
    }),
  ),
  place(say('Goes where the code of the page sends it', 'Sayfanın kodu nereye gönderirse oraya gidiyor'), say('The page calls moveTo(), once with a place and once to send it back to its corner.', 'Sayfa moveTo() çağırıyor: önce bir yer vererek, sonra köşesine geri göndermek için.'), (watch) =>
    withChat(watch, {}, async ({ chat, root, events }) => {
      const isPlaced = () => (root.querySelector('.dock') as HTMLElement).hasAttribute('data-placed');
      chat.moveTo('20% 30%');
      must(isPlaced(), 'It stays where it is.');
      await watch.look();
      chat.moveTo(null);
      must(!isPlaced(), 'It does not go back.');
      must((events.move ?? []).length === 2, 'The page is not told.');
    }),
  ),
];

const parts = inChapter({ name: say('Logo and visibility', 'Logo ve görünürlük'), about: say('What it looks like, which parts it has, and where and when it shows.', 'Neye benziyor, hangi parçaları var, nerede ve ne zaman görünüyor.') });

export const partChecks = (part: WidgetPart): LabCheck[] => [
  parts(say('Wears your logo: picture, GIF and drawing', 'Logonuzu takıyor: resim, GIF ve çizim'), say('A GIF, a drawing, another picture for the button, and one that does not exist: then the living face comes back.', 'Bir GIF, bir çizim, düğmede ayrı bir resim ve bulunamayan bir resim: o zaman canlı yüz geri geliyor.'), async (watch) => {
    for (const avatarUrl of [GIF, SVG]) {
      await withChat(watch, { avatarUrl, open: true }, async ({ root }) => {
        const pictures = [...root.querySelectorAll<HTMLImageElement>('.face .still')];
        must(pictures.length > 1, 'The logo is not everywhere.');
        if (isDrawn()) await until('The logo', () => pictures.every((picture) => picture.tagName !== 'IMG' || (picture.complete && picture.naturalWidth > 0)));
      });
    }
    await withChat(watch, { avatarUrl: SVG, launcherUrl: GIF, avatarBusyUrl: GIF, avatarShape: 'free' }, async ({ root }) => {
      must(root.querySelector('.mark .still')?.getAttribute('src') === GIF, 'The button does not show its own picture.');
      must(root.querySelector('.header-face .busy'), 'There is no picture for when it answers.');
      await until('The free picture', () => root.querySelector('.launcher')?.hasAttribute('data-free'));
    });
    if (!isDrawn()) return;
    await withChat(watch, { avatarUrl: 'data:image/png;base64,AAAA' }, async ({ root }) => void (await until('The face, when the logo is not there', () => !root.querySelector('.face')?.hasAttribute('data-picture'))));
  }),
  parts(say('Leaves out the parts you hide', 'Gizlediğiniz parçaları göstermiyor'), say('Everything that can be hidden is hidden at once.', 'Gizlenebilen her şey aynı anda gizleniyor.'), async (watch) => {
    const pieces = part.options.find((option) => option.name === 'hide')?.choices?.map((choice) => choice.value) ?? [];
    must(pieces.length, 'The editor offers nothing to hide.');
    const names: Partial<Record<string, string>> = { header: 'header', face: 'face', menu: 'menu-button', size: 'size-button', close: 'close-button', badge: 'badge' };
    await withChat(watch, { hide: pieces as ChatSettings['hide'], layout: 'inline' }, async ({ frame, root }) => {
      must(frame.dataset.hide === pieces.join(' '), `It leaves out ${frame.dataset.hide ?? 'nothing'}.`);
      if (!isDrawn()) return;
      const still = pieces.filter((piece) => [...root.querySelectorAll<HTMLElement>(`.panel [part~="${names[piece] ?? piece}"]`)].some((element) => element.getClientRects().length));
      must(!still.length, `Still there: ${still.join(', ')}`);
    });
  }),
  parts(say('Knows every choice of its editor', 'Editördeki her seçimi tanıyor'), say('Every choice of every setting is taken in turn, while the chat is on the page.', 'Sohbet sayfadayken her ayarın her seçeneği sırayla deneniyor.'), async (watch) => {
    const real = console.warn;
    const said: string[] = [];
    let count = 0;
    console.warn = (...words: unknown[]) => void said.push(words.join(' '));
    try {
      await withChat(watch, {}, async ({ chat }) => {
        for (const { name, choices } of part.options.filter((option) => option.kind === 'choice' && option.choices)) {
          for (const { value } of choices ?? []) {
            chat.configure({ [name]: value });
            count += 1;
            await wait(isDrawn() ? 20 : 0);
            await watch.look(0.07);
          }
          chat.configure({ [name]: undefined });
        }
      });
    } finally {
      console.warn = real;
    }
    const unknown = said.filter((text) => text.includes('There is no'));
    must(!unknown.length, unknown.join(' '));
    return String(count);
  }),
  parts(say('Stays away from the pages and devices you leave out', 'İstemediğiniz sayfada ve cihazda görünmüyor'), say('It is told on which pages and devices to show, and has to go and come back accordingly.', 'Hangi sayfada ve cihazda görüneceği söyleniyor; ona göre kaybolup geri gelmeli.'), (watch) =>
    withChat(watch, {}, async ({ chat, frame }) => {
      for (const [pages, isHere] of [[['/nowhere/*'], false], [['*'], true], [['!*'], false], [[], true]] as const) {
        chat.configure({ pages });
        await until(`The chat with pages “${pages.join()}”`, () => frame.hidden !== isHere);
        await watch.look(0.45);
      }
      chat.configure({ devices: isPhone() ? 'desktop' : 'phone' });
      await until('An empty page on the other device', () => frame.hidden);
      await watch.look(0.45);
      chat.configure({ devices: 'all' });
      await until('The chat on every device', () => !frame.hidden);
    }),
  ),
  parts(say('Opens by itself when you want that, once', 'İstediğinizde kendiliğinden açılıyor, bir kez'), say('It opens after the time you set. When the page is loaded again in the same tab, it stays closed.', 'Ayarladığınız süreden sonra açılıyor. Aynı sekmede sayfa yenilenince kapalı kalıyor.'), async (watch) => {
    window.sessionStorage.removeItem(MARK);
    try {
      await withChat(watch, { openAfterMs: 1 }, async ({ chat }) => {
        if (!isPhone()) await until('The window', () => chat.isOpen);
      });
      await withChat(watch, { openAfterMs: 1 }, async ({ chat }) => {
        await wait(60);
        must(!chat.isOpen, 'It opened again in the same tab.');
      });
    } finally {
      window.sessionStorage.removeItem(MARK);
    }
  }),
];
