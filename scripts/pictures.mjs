#!/usr/bin/env node
/**
 * Makes the pictures of the documentation: a film of the whole SDK from its simulator, and
 * from the gallery a film of the chat, one of its place and logo, the twelve themes, the six
 * layouts, the icon and the preview for social networks. Everything comes from the demo
 * server, so no wizmoni is needed. It drives the Chrome installed on this machine (no
 * browser download).
 *
 *   npm run docs:pictures                                   # everything
 *   npm run docs:pictures -- --only film --languages tr --modes dark
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { build as bundle, context } from 'esbuild';
import gifenc from 'gifenc';
import { chromium } from 'playwright-core';
import pngjs from 'pngjs';
import { cssText } from './css-text.mjs';
import { gallery } from './site.mjs';

const { GIFEncoder, quantize } = gifenc;
const { PNG } = pngjs;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const { values: args } = parseArgs({
  options: {
    only: { type: 'string', default: 'sdk,film,place,themes,layouts,icon,social' },
    languages: { type: 'string', default: 'en,tr' },
    modes: { type: 'string', default: 'light,dark' },
    out: { type: 'string', default: join(ROOT, 'docs', 'assets') },
    chrome: { type: 'string' },
  },
});

const list = (text) => text.split(',').map((item) => item.trim()).filter(Boolean);
const only = new Set(list(args.only));
const LAYOUTS = ['bubble', 'popup', 'sidebar', 'bar', 'inline', 'page'];
const FILMED = ['classic', 'candy', 'midnight', 'paper', 'glass', 'sunset', 'terminal', 'brutal'];
const FILM = { width: 980, height: 640 };
/** The film is taken in slow motion, so that every movement has enough frames. */
const PACE = 5;
const SAME = 3;
const COLOURS = { light: { back: '#f3f2f9', ink: '#17152a', soft: '#625f7c', line: '#dcd9ea' }, dark: { back: '#0c0c13', ink: '#f1f0f9', soft: '#a6a3bd', line: '#2b2a3b' } };

const endOf = (language, mode) => `${language}${mode === 'dark' ? '-dark' : ''}`;
/** Without its movements the face never blinks in a still picture. */
const still = { reducedMotion: 'reduce' };
const quiet = 'html{scrollbar-width:none}::-webkit-scrollbar{display:none}*{caret-color:transparent!important}';

const drawPointer = ({ x, y, pressed }) => {
  let pointer = document.getElementById('film-pointer');
  if (!pointer) {
    pointer = document.createElement('div');
    pointer.id = 'film-pointer';
    pointer.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;width:26px;height:26px;pointer-events:none;filter:drop-shadow(0 2px 3px rgb(0 0 0/.4))';
    pointer.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5 20 11.4l-7 1.7-3.6 6.4z" fill="#fff" stroke="#17152a" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.append(pointer);
  }
  pointer.style.transform = `translate(${x - 4}px,${y - 3}px) scale(${pressed ? 0.82 : 1})`;
};

const drawLabel = ({ text }) => {
  let label = document.getElementById('film-label');
  if (!label) {
    label = document.createElement('div');
    label.id = 'film-label';
    label.style.cssText = 'position:fixed;left:40px;bottom:30px;z-index:2147483646;padding:9px 17px;border-radius:12px;background:#17152a;color:#fff;font:600 19px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 0 0 1px rgb(255 255 255/.16),0 10px 30px -8px rgb(0 0 0/.5)';
    document.documentElement.append(label);
  }
  label.hidden = !text;
  label.style.display = text ? 'block' : 'none';
  label.textContent = text;
};

const until = (time) => new Promise((resolve) => setTimeout(resolve, Math.max(0, time - performance.now())));
const eased = (part) => (part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2);

async function slowly(page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Animation.enable');
  await session.send('Animation.setPlaybackRate', { playbackRate: 1 / PACE });
}

/** What the films are taken with: a pointer that clicks and pulls, a label with the code, and the frames so far. */
async function camera(browser, base, language, mode) {
  const page = await browser.newPage({ viewport: FILM, deviceScaleFactor: 1, colorScheme: mode, locale: language });
  await page.goto(`${base}/stage.html?lang=${language}&mode=${mode}&scene=closed&pace=${PACE}`);
  await page.addStyleTag({ content: quiet });
  await page.waitForTimeout(1_500);
  await slowly(page);
  const shots = [];
  let scene = 0;
  const at = { x: 470, y: 330 };
  const snap = async (delay) => shots.push({ png: await page.screenshot({ type: 'png' }), delay, scene });
  const live = async (ms, every = 60) => {
    const start = performance.now();
    for (let time = 0; time < ms; time += every) {
      await until(start + time * PACE);
      await snap(every);
    }
    await until(start + ms * PACE);
  };
  const point = (pressed = false) => page.evaluate(drawPointer, { ...at, pressed });
  const glide = async (to, steps, pressed = false) => {
    const from = { ...at };
    for (let step = 1; step <= steps; step += 1) {
      at.x = from.x + (to.x - from.x) * eased(step / steps);
      at.y = from.y + (to.y - from.y) * eased(step / steps);
      await page.mouse.move(at.x, at.y);
      await point(pressed);
      await live(45, 45);
    }
  };
  const move = async (target, steps = 13) => {
    const box = await target.boundingBox();
    await glide({ x: box.x + Math.min(box.width / 2, 150), y: box.y + box.height / 2 }, steps);
  };
  const press = async () => {
    await point(true);
    await live(90, 90);
  };
  const click = async (target) => {
    await move(target);
    await press();
    await page.mouse.click(at.x, at.y);
    await point();
  };
  const pull = async (target, by, steps = 18) => {
    await move(target);
    await press();
    await page.mouse.down();
    await glide({ x: at.x + by.x, y: at.y + by.y }, steps, true);
    await page.mouse.up();
    await point();
  };
  const say = async (text) => {
    scene += 1;
    await page.evaluate(drawLabel, { text });
  };
  const show = async (look, text, hold = 800) => {
    await say(text);
    await page.evaluate(({ search, mode: shade }) => {
      const start = { preset: 'aurora', layout: 'bubble', accent: '', launcher: '', launcherMotion: 'none', avatarShape: 'theme', corner: 'bottom-right', position: '', draggable: false, dragPart: 'both', snap: 'none', resizable: false, locale: '', font: '', sizes: {} };
      window.stage.show({ ...start, mode: shade, ...search }, undefined);
    }, { search: look, mode });
    await live(280, 70);
    await snap(hold);
  };
  const keep = async (name) => {
    await page.close();
    const bytes = encode(shots);
    const file = `${name}-${endOf(language, mode)}.gif`;
    await writeFile(join(args.out, file), bytes);
    console.log(`${file}: ${(shots.reduce((sum, shot) => sum + shot.delay, 0) / 1000).toFixed(1)} s, ${(bytes.length / 1e6).toFixed(2)} MB`);
  };
  await point();
  return { page, live, snap, move, click, pull, say, show, keep };
}

const simulator = () =>
  Promise.all(
    [['src/cdn.ts', 'Wizmoni'], ['src/lab.ts', 'WizmoniLab']].map(async ([entry, globalName]) => {
      const { outputFiles } = await bundle({ absWorkingDir: ROOT, entryPoints: [entry], bundle: true, format: 'iife', globalName, target: 'es2020', write: false, plugins: [cssText], define: { __SDK_VERSION__: JSON.stringify('film') }, logLevel: 'warning' });
      return outputFiles[0].text;
    }),
  );

const SHELL = {
  light: { back: '#e9eefb', bar: '#ffffff', code: '#0b1222', ink: '#0f1a33', soft: '#4a5876', line: '#d5deee' },
  dark: { back: '#060a13', bar: '#0d1426', code: '#0b1222', ink: '#f5f7fb', soft: '#a8b4cf', line: '#22304d' },
};

const CHAPTERS = {
  en: [
    { title: 'On your site', about: 'One call, and it stands on your page.', file: 'site.ts' },
    { title: 'On your server', about: 'Reach people where they already are.', file: 'server.ts' },
    { title: 'Where your team works', about: 'What needs a person arrives there.', file: 'server.ts' },
    { title: 'Back in your code', about: 'Everything that happens, as it happens.', file: 'events.ts' },
  ],
  tr: [
    { title: 'Sitenizde', about: 'Tek bir çağrıyla sayfanızda.', file: 'site.ts' },
    { title: 'Sunucunuzda', about: 'İnsanlara zaten oldukları yerde ulaşın.', file: 'server.ts' },
    { title: 'Ekibinizin çalıştığı yerde', about: 'İnsan gereken iş oraya gelir.', file: 'server.ts' },
    { title: 'Yine kodunuzda', about: 'Olan her şey, olduğu anda.', file: 'events.ts' },
  ],
};

const SAMPLES = {
  en: { ready: 'Your order is on its way.', question: 'Is tomorrow a good day?', yes: 'Yes', later: 'Another day', ticket: 'The invoice page is empty', about: 'Seen by two customers today.', ask: 'How long does delivery take?' },
  tr: { ready: 'Siparişiniz yola çıktı.', question: 'Yarın sizin için uygun mu?', yes: 'Evet', later: 'Başka bir gün', ticket: 'Fatura sayfası boş', about: 'Bugün iki müşteri bildirdi.', ask: 'Teslimat ne kadar sürer?' },
};

const codeOf = ({ ready, question, yes, later, ticket }) => [
  `import { createChat }\n  from '@wizmoni/sdk/chat';\n\ncreateChat({\n  apiUrl,\n  bot,\n  publishableKey,\n  preset: 'candy',\n  accent: '#6d4aff',\n});`,
  `const bot = wizmoni.bot(id);\n\nawait bot.whatsapp.send(to, {\n  type: 'buttons',\n  text: '${ready}\n    ${question}',\n  buttons: [\n    { id: 'yes', label: '${yes}' },\n    { id: 'later',\n      label: '${later}' },\n  ],\n});`,
  `await bot.tickets.create({\n  title:\n    '${ticket}',\n  priority: 'high',\n  reference: 'case-12',\n});`,
  `wizmoni.events.subscribe({\n  on: {\n    'message.created':\n      ({ message }) =>\n        save(message),\n    'ticket.updated':\n      ({ ticket }) =>\n        update(ticket),\n  },\n});`,
];

async function whole(browser, _, language, mode) {
  const scripts = await simulator();
  const colors = SHELL[mode];
  const mark = (await iconSvg()).replace('<svg ', '<svg width="40" height="40" ');
  const page = await browser.newPage({ viewport: FILM, deviceScaleFactor: 1, colorScheme: mode, locale: language });
  page.setDefaultTimeout(10_000);
  page.on('console', (message) => message.type() === 'error' && console.error(message.text()));
  await page.setContent(`<!doctype html><style>*{box-sizing:border-box;margin:0}body{height:640px;overflow:hidden;background:${colors.back};color:${colors.ink};font-family:system-ui,sans-serif}
  header{display:flex;align-items:center;gap:14px;height:72px;padding:0 24px;background:${colors.bar};border-bottom:1px solid ${colors.line}}header svg{flex:none}header div{flex:1;min-width:0}b{display:block;font-size:21px;line-height:1.25;letter-spacing:-.01em}p{color:${colors.soft};font-size:15px;line-height:1.35}
  ol{display:flex;gap:6px;padding:0;list-style:none}ol i{display:block;width:8px;height:8px;border-radius:8px;background:${colors.line}}ol i.on{width:26px;background:linear-gradient(90deg,#4cc9f0,#8b7bff)}
  main{display:grid;grid-template-columns:372px 1fr;gap:18px;height:568px;padding:20px}section{display:flex;flex-direction:column;min-width:0;border-radius:14px;overflow:hidden;background:${colors.code};color:#dbe4fb;box-shadow:0 0 0 1px ${mode === 'dark' ? colors.line : 'transparent'},0 18px 40px -22px rgb(10 20 50/.6)}
  section small{padding:13px 18px 11px;border-bottom:1px solid #1d2844;color:#8f9dc0;font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace}pre{flex:1;padding:16px 18px;font:14.5px/1.62 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre}pre u{text-decoration:none}.s{color:#9be9c0}.k{color:#8fb4ff}.f{color:#c9b6ff}.c{display:inline-block;width:8px;height:17px;vertical-align:-3px;background:#4cc9f0}
  figure{position:relative;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 0 0 1px ${colors.line},0 18px 40px -22px rgb(10 20 50/.5)}iframe{display:block;width:689px;height:660px;border:0;transform:scale(.8);transform-origin:0 0}</style>
  <header>${mark}<div><b></b><p></p></div><ol>${'<li><i></i></li>'.repeat(4)}</ol></header><main><section><small></small><pre></pre></section><figure><iframe></iframe></figure></main>`);
  await page.evaluate(async (texts) => {
    const frame = document.querySelector('iframe');
    const closing = '</' + 'script>';
    await new Promise((resolve) => {
      frame.addEventListener('load', resolve, { once: true });
      frame.srcdoc = `<!doctype html><meta charset="utf-8"><style>html{scrollbar-width:none}</style><body>${texts.map((text) => `<script>${text.replaceAll('</' + 'script', '<\\/script')}${closing}`).join('')}`;
    });
    const { port1, port2 } = new MessageChannel();
    window.lab = port1;
    await new Promise((resolve) => {
      port1.onmessage = ({ data }) => {
        if (data.type === 'ready') resolve();
        if (data.type === 'problem' || data.kind === 'failed') console.error(JSON.stringify(data));
      };
      frame.contentWindow.WizmoniLab.start(port2);
    });
  }, scripts);
  const inner = page.frames().find((frame) => frame.parentFrame());
  const order = (what) => page.evaluate((message) => window.lab.postMessage(message), what);
  const show = (part, settings = {}) => order({ type: 'show', showing: { product: 'bots', part, language, page: { kind: 'shop', mode, phone: { kind: 'iphone', mode } }, settings, person: null, subject: {} } });
  const call = (on, path, args, gives = 'value') => order({ type: 'call', id: `c${path}`, call: { on, path, args, gives } });
  const shots = [];
  let scene = 0;
  const snap = async (delay) => shots.push({ png: await page.screenshot({ type: 'png' }), delay, scene });
  const live = async (ms) => {
    const start = performance.now();
    let before = start;
    while (performance.now() - start < ms) {
      const png = await page.screenshot({ type: 'png' });
      await until(before + 70);
      const now = performance.now();
      shots.push({ png, delay: Math.round((now - before) / 10) * 10, scene });
      before = now;
    }
  };
  const write = async (text) => {
    for (let to = 0; to <= text.length + 8; to += 9) {
      await page.evaluate((part) => {
        const safe = part.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        document.querySelector('pre').innerHTML = `${safe.replace(/('[^']*'?)|\b(import|from|const|await)\b|\b([a-z][A-Za-z]*)(?=\()/g, (all, quoted, word, call) => (quoted ? `<u class=s>${quoted}</u>` : word ? `<u class=k>${word}</u>` : `<u class=f>${call}</u>`))}<u class=c></u>`;
      }, text.slice(0, to));
      await snap(45);
    }
  };
  const words = SAMPLES[language];
  const begin = async (at) => {
    scene += 1;
    await page.evaluate(
      ({ title, about, file, index }) => {
        document.querySelector('b').textContent = title;
        document.querySelector('p').textContent = about;
        document.querySelector('small').textContent = file;
        document.querySelector('pre').textContent = '';
        document.querySelectorAll('ol i').forEach((dot, place) => dot.classList.toggle('on', place === index));
      },
      { ...CHAPTERS[language][at], index: at },
    );
    await page.waitForTimeout(500);
    await snap(500);
    await write(codeOf(words)[at]);
  };

  await show('chat', { preset: 'candy', accent: '#6d4aff' });
  const unseen = await inner.addStyleTag({ content: 'wizmoni-chat{opacity:0!important}' });
  await begin(0);
  await unseen.evaluate((style) => style.remove());
  await live(900);
  await order({ type: 'act', act: 'open' });
  await live(900);
  await order({ type: 'act', act: 'ask', text: words.ask });
  await live(3_600);
  await snap(1_300);

  await show('whatsapp');
  await begin(1);
  await call('bot', 'whatsapp.send', ['+31612345678', { type: 'buttons', text: `${words.ready} ${words.question}`, buttons: [{ id: 'yes', label: words.yes }, { id: 'later', label: words.later }] }]);
  await live(2_000);
  await snap(1_500);

  await show('slack');
  await begin(2);
  await call('bot', 'tickets.create', [{ title: words.ticket, body: words.about, priority: 'high', reference: 'case-12' }]);
  const card = inner.locator('.card').last();
  await page.waitForTimeout(250);
  await card.evaluate((item) => {
    for (let box = item.parentElement; box; box = box.parentElement) box.scrollTop = box.scrollHeight;
  });
  await live(1_300);
  await card.locator('.button').first().evaluate((item) => item.click());
  await live(900);
  await snap(1_500);

  await show('events');
  await inner.evaluate(() => window.scrollTo(0, 0));
  await call('client', 'events.stream', [{}], 'events');
  await begin(3);
  for (const act of ['whatsapp', 'ticket', 'meeting', 'resolve']) {
    await order({ type: 'act', act });
    await live(850);
  }
  await snap(2_200);
  await page.close();
  const bytes = encode(shots);
  const file = `sdk-${endOf(language, mode)}.gif`;
  await writeFile(join(args.out, file), bytes);
  console.log(`${file}: ${(shots.reduce((sum, shot) => sum + shot.delay, 0) / 1000).toFixed(1)} s, ${(bytes.length / 1e6).toFixed(2)} MB`);
}

/** Opens the chat, asks something, and tries themes and layouts on the same conversation. */
async function film(browser, base, language, mode) {
  const { page, live, snap, move, click, say, show, keep } = await camera(browser, base, language, mode);
  await live(600, 100);
  await click(page.locator('.opener').first());
  await live(1_000, 50);
  await click(page.locator('.starters button').first());
  await say('');
  await live(500, 80);
  await move(page.locator('.hero button').nth(1), 9);
  await live(3_500, 90);
  await snap(1_200);
  for (const preset of FILMED) await show({ preset }, `preset="${preset}"`, 620);
  await show({ accent: '#0F766E' }, 'accent="#0f766e"', 620);
  await show({ layout: 'popup' }, 'layout="popup"', 900);
  await show({ layout: 'sidebar' }, 'layout="sidebar"', 900);
  await show({ layout: 'bar' }, 'layout="bar"', 900);
  await show({}, '', 1_200);
  await keep('chat');
}

/** Gives the button a logo and a place of its own, then drags it, its window and the window's corner. */
async function place(browser, base, language, mode) {
  const { page, live, snap, click, pull, say, show, keep } = await camera(browser, base, language, mode);
  const logo = { launcher: 'avatar', avatarShape: 'free', accent: '#C2410C', sizes: { launcherSize: 76 } };
  const free = { ...logo, position: '100% 45%', draggable: true, snap: 'side', resizable: true };
  await live(300, 100);
  await show(logo, 'avatarUrl="lamp.svg"', 1_100);
  await show({ ...logo, position: '100% 45%' }, 'position="100% 45%"', 500);
  await live(400, 80);
  await snap(500);
  await show(free, 'draggable snap="side"', 200);
  await pull(page.locator('.opener').first(), { x: -560, y: 60 });
  await live(500, 60);
  await snap(500);
  await click(page.locator('.opener').first());
  await live(600, 60);
  await snap(400);
  await pull(page.locator('[part~="title"]').first(), { x: 190, y: -20 });
  await snap(500);
  await say('resizable');
  await pull(page.locator('.grip').first(), { x: 90, y: -40 }, 12);
  await snap(1_800);
  await keep('place');
}

/** Stores only what changes from one frame to the next, with the best colors for what changes in each scene. */
function encode(shots) {
  const { width, height } = FILM;
  const frames = shots.map((shot) => ({ ...shot, data: PNG.sync.read(shot.png).data }));
  const gif = GIFEncoder();
  let shown = null;
  for (const scene of new Set(frames.map((frame) => frame.scene))) {
    const own = frames.filter((frame) => frame.scene === scene);
    const palette = paletteOf(changedIn(own, shown));
    const nearest = finder(palette);
    const clear = palette.length;
    const table = [...palette, [0, 0, 0]];
    let held = null;
    const flush = () => held && gif.writeFrame(held.index, width, height, { palette: table, delay: held.delay, transparent: !held.full, transparentIndex: clear, dispose: 1 });
    for (const { data, delay } of own) {
      const index = new Uint8Array(width * height);
      const full = !shown;
      let changed = 0;
      for (let pixel = 0, at = 0; pixel < index.length; pixel += 1, at += 4) {
        if (!full && isSame(data, shown, at)) {
          index[pixel] = clear;
          for (let channel = 0; channel < 3; channel += 1) data[at + channel] = shown[at + channel];
        } else {
          index[pixel] = nearest(data, at);
          changed += 1;
        }
      }
      if (held && !changed) held.delay += delay;
      else {
        flush();
        held = { index, full, delay };
      }
      shown = data;
    }
    flush();
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}

const isSame = (one, other, at) => Math.abs(one[at] - other[at]) + Math.abs(one[at + 1] - other[at + 1]) + Math.abs(one[at + 2] - other[at + 2]) <= SAME;
const colorAt = (data, at) => (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
const partsOf = (color) => [color >> 16, (color >> 8) & 255, color & 255];

function changedIn(frames, before) {
  const picks = frames.length <= 5 ? frames : [0, 0.25, 0.5, 0.75, 1].map((part) => frames[Math.round(part * (frames.length - 1))]);
  const colors = [];
  for (const { data } of picks) for (let at = 0; at < data.length; at += 4) if (!before || !isSame(data, before, at)) colors.push(colorAt(data, at));
  return colors.length ? colors : [0];
}

/** Colors of large areas are kept exactly, so that they look the same in every scene; the others share what is left. */
function paletteOf(colors) {
  const counts = new Map();
  for (const color of colors) counts.set(color, (counts.get(color) ?? 0) + 1);
  const exact = [...counts].filter(([, count]) => count > colors.length / 1_500).sort((a, b) => b[1] - a[1]).slice(0, 80).map(([color]) => color);
  const kept = new Set(exact);
  const rest = colors.filter((color) => !kept.has(color));
  if (!rest.length) return exact.map(partsOf);
  const pixels = new Uint8Array(rest.length * 4);
  rest.forEach((color, position) => pixels.set([...partsOf(color), 255], position * 4));
  return [...exact.map(partsOf), ...quantize(pixels, 255 - exact.length, { format: 'rgb565' })];
}

function finder(palette) {
  const known = new Map(palette.map(([red, green, blue], index) => [(red << 16) | (green << 8) | blue, index]));
  return (data, at) => {
    const color = colorAt(data, at);
    const found = known.get(color);
    if (found !== undefined) return found;
    let best = 0;
    let least = Infinity;
    for (const [index, [red, green, blue]] of palette.entries()) {
      const distance = 2 * (red - data[at]) ** 2 + 4 * (green - data[at + 1]) ** 2 + 3 * (blue - data[at + 2]) ** 2;
      if (distance < least) [least, best] = [distance, index];
    }
    known.set(color, best);
    return best;
  };
}

/** The twelve themes in one picture. */
async function themes(browser, base, language, mode) {
  const page = await browser.newPage({ viewport: { width: 1_760, height: 900 }, deviceScaleFactor: 1.5, colorScheme: mode, locale: language, ...still });
  await page.goto(`${base}/wall.html?lang=${language}&mode=${mode}&talk&pace=0`);
  await page.addStyleTag({ content: `${quiet}.wall{padding:22px 34px 34px}.wall header{display:none}#wall{grid-template-columns:repeat(6,minmax(0,1fr));gap:26px 22px}#wall h2{margin-bottom:9px;font-size:18px;text-align:center}#wall h2 a{text-decoration:none}#wall .place{height:640px;zoom:.66}#wall .place[data-preset='glass']{height:660px}` });
  await page.waitForTimeout(2_500);
  await save(page, `themes-${endOf(language, mode)}.jpg`, { fullPage: true });
}

/** The six layouts in one picture. */
async function layouts(browser, base, language, mode) {
  const shots = [];
  for (const layout of LAYOUTS) {
    const page = await browser.newPage({ viewport: { width: 1_100, height: 720 }, deviceScaleFactor: 1, colorScheme: mode, locale: language, ...still });
    await page.goto(`${base}/stage.html?lang=${language}&mode=${mode}&layout=${layout}&scene=${layout === 'page' ? 'start' : 'talk'}&pace=0`);
    await page.addStyleTag({ content: quiet });
    await page.waitForTimeout(2_200);
    shots.push(`data:image/png;base64,${(await page.screenshot({ type: 'png' })).toString('base64')}`);
    await page.close();
  }
  const { back, soft, line } = COLOURS[mode];
  const page = await browser.newPage({ viewport: { width: 1_760, height: 900 }, deviceScaleFactor: 1.5 });
  await page.setContent(`<style>*{box-sizing:border-box;margin:0}body{display:grid;grid-template-columns:repeat(3,1fr);gap:26px;padding:34px;background:${back}}img{display:block;width:100%;border-radius:12px;box-shadow:0 0 0 1px ${line}}figcaption{margin-top:11px;color:${soft};font:600 19px ui-monospace,SFMono-Regular,Menlo,monospace;text-align:center}</style>${shots.map((shot, index) => `<figure><img src="${shot}"><figcaption>${LAYOUTS[index]}</figcaption></figure>`).join('')}`);
  await save(page, `layouts-${endOf(language, mode)}.jpg`, { fullPage: true });
}

async function save(page, name, options = {}) {
  const bytes = await page.screenshot({ type: 'jpeg', quality: 86, ...options });
  await writeFile(join(args.out, name), bytes);
  await page.close();
  console.log(`${name}: ${(bytes.length / 1e3).toFixed(0)} kB`);
}

const iconSvg = async () => (await readFile(join(ROOT, 'docs', 'assets', 'icon.svg'), 'utf8')).trim();

async function icon(browser) {
  const page = await browser.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 1 });
  await page.setContent(`<body style="margin:0">${(await iconSvg()).replace('<svg ', '<svg width="256" height="256" ')}`);
  await save(page, 'icon.png', { type: 'png', quality: undefined, omitBackground: true });
}

/** What social networks show for a link to the repository. */
async function social(browser, base) {
  const wall = await browser.newPage({ viewport: { width: 1_500, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'en', ...still });
  await wall.goto(`${base}/wall.html?lang=en&mode=light&talk&pace=0&themes=aurora,candy,midnight`);
  await wall.addStyleTag({ content: `${quiet}html,body{background:transparent!important}#wall{grid-template-columns:repeat(3,380px)}` });
  await wall.waitForTimeout(2_000);
  const cards = [];
  for (const preset of ['midnight', 'candy', 'aurora']) cards.push(`data:image/png;base64,${(await wall.locator(`.place[data-preset="${preset}"]`).screenshot({ type: 'png', omitBackground: true })).toString('base64')}`);
  await wall.close();
  const page = await browser.newPage({ viewport: { width: 1_280, height: 640 }, deviceScaleFactor: 1 });
  await page.setContent(`<style>*{box-sizing:border-box;margin:0}body{position:relative;height:640px;overflow:hidden;background:radial-gradient(circle at 84% 20%,#dcd9ff,transparent 52%),radial-gradient(circle at 60% 104%,#cfeefb,transparent 46%),#fbfaff;color:#17152a;font-family:system-ui,sans-serif}
  .text{position:absolute;top:120px;left:72px;width:560px}.name{display:flex;align-items:center;gap:16px;font-size:34px;font-weight:700;letter-spacing:-.02em}h1{margin:34px 0 22px;font-size:57px;line-height:1.04;letter-spacing:-.035em}p{color:#5a5674;font-size:25px;line-height:1.42}
  .card{position:absolute;width:318px;border-radius:20px;box-shadow:0 30px 70px -24px rgb(30 18 90/.45)}</style>
  <div class="text"><div class="name">${(await iconSvg()).replace('<svg ', '<svg width="58" height="58" ')}wizmoni SDK</div><h1>wizmoni, inside your own product</h1><p>Use its features in your site, your app and your server. Bots first, more to come.</p></div>
  ${cards.map((card, index) => `<img class="card" src="${card}" style="left:${[664, 792, 920][index]}px;top:${[54, 96, 138][index]}px;rotate:${[-7, -1, 5][index]}deg">`).join('')}`);
  await save(page, 'social-preview.png', { type: 'png', quality: undefined });
}

await mkdir(args.out, { recursive: true });
const build = await context({ ...gallery({ isDev: true }), write: false });
const { port } = await build.serve({ host: '127.0.0.1', port: 0, servedir: 'examples/gallery' });
const browser = await chromium.launch(args.chrome ? { executablePath: args.chrome } : { channel: 'chrome' });
try {
  const base = `http://127.0.0.1:${port}`;
  if (only.has('icon')) await icon(browser);
  if (only.has('social')) await social(browser, base);
  const kinds = list(args.languages).flatMap((language) => list(args.modes).map((mode) => [language, mode]));
    if (only.has('sdk')) for (const [language, mode] of kinds) await whole(browser, base, language, mode);
  for (const [name, work] of [['themes', themes], ['layouts', layouts], ['film', film], ['place', place]]) if (only.has(name)) await Promise.all(kinds.map(([language, mode]) => work(browser, base, language, mode)));
} finally {
  await browser.close();
  await build.dispose();
}
