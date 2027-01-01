import type { Wizmoni } from '../../../client';
import { argumentsOf, samplesOf } from '../../../core/lab/arrange';
import type { Call } from '../../../core/lab/protocol';
import type { LabCheck } from '../../../core/lab/run';
import { carryOut, failureOf, plain } from '../../../core/lab/run';
import type { Watch } from '../../../core/lab/watch';
import type { Operation, ServerPart } from '../../../core/manifest';
import { SIMULATED } from '../../../core/simulated';
import { VIEW_PARTS, openView } from './server-views';
import { inChapter, isPhone, must, patienceOf, samples, serverFor, wait } from './trial';

/** What these give is only read by code: nobody at the other end sees anything. */
const FOR_CODE = ['can', 'get', 'bots.list', 'key', 'events.list'];
/** How long there is something to see after the call, in looks. */
const GOES_ON: Partial<Record<string, number>> = { 'meet.join': 4, 'whatsapp.send': 1.8, ask: 2, stream: 2 };
const LONGEST = 420;
/** How many signs fit on a line of the card: with something to look at beside it, and on its own. */
const BESIDE = 33;
const ALONE = 66;

type Writes = (indent: string) => string;

/** Several things on one line where they fit, otherwise one below the other. */
function listed(open: string, close: string, items: readonly Writes[], room: number, indent: string): string {
  if (!items.length) return `${open}${close}`;
  const gap = open.endsWith('{') ? ' ' : '';
  const line = `${open}${gap}${items.map((item) => item(indent)).join(', ')}${gap}${close}`;
  if (!line.includes('\n') && indent.length + line.length <= room) return line;
  const deeper = `${indent}  `;
  return `${open}\n${items.map((item) => `${deeper}${item(deeper)},\n`).join('')}${indent}${close}`;
}

/** A value the way it stands in code. */
const written = (value: unknown, room: number, before = ''): Writes => (indent) => {
  if (typeof value === 'string') return `${before}'${value.replace(/\n/g, '\\n')}'`;
  if (typeof value !== 'object' || value === null) return `${before}${String(value)}`;
  if (Array.isArray(value)) return listed(`${before}[`, ']', value.map((item) => written(item, room)), room, indent);
  return listed(`${before}{`, '}', Object.entries(value).map(([name, item]) => written(item, room, `${name}: `)), room, indent);
};

const cut = (text: string) => (text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text);

export function codeOf({ on, path, args, gives }: Call, room: number): string {
  const isRead = gives === 'answer' || gives === 'events';
  const [before, after] = isRead ? ['for await (const event of ', ')'] : ['await ', ''];
  const name = `${before}${on === 'bot' ? 'bot' : 'wizmoni'}.${path}(`;
  const [only] = args;
  const isOneThing = args.length === 1 && typeof only === 'object' && only !== null;
  return cut(`${isOneThing ? `${written(only, room, name)('')})` : listed(name, ')', args.map((item) => written(item, room)), room, '')}${after}`);
}

/** Makes one call with the values its form starts with, on a server of its own. */
async function tryOut(client: typeof Wizmoni, part: ServerPart, { call: path, on, args, fields, gives }: Operation, watch: Watch): Promise<string | undefined> {
  const demo = serverFor(watch);
  const wizmoni = new client({ ...demo.server, maxRetries: 0, [SIMULATED]: true } as ConstructorParameters<typeof Wizmoni>[0]);
  const call: Call = { on, path, args: argumentsOf({ args }, samplesOf(fields, watch.tongue)), gives };
  const control = new AbortController();
  const enough = watch.isOn ? 4 : 1;
  let pieces = 0;
  const hasView = watch.isOn && VIEW_PARTS.includes(part.id) && !FOR_CODE.includes(path);
  watch.tell(codeOf(call, hasView || isPhone() ? BESIDE : ALONE));
  const view = hasView ? openView(part.id, demo, watch.tongue) : null;
  view?.redraw();
  if (view) await watch.look(0.7);
  const making = gives === 'events' ? setInterval(() => demo.desk.personWrites('c_order', samples(watch).whatsapp), watch.ms(700) || 40) : undefined;
  view?.before(call);
  const given = carryOut(on === 'bot' ? wizmoni.bot(demo.config.bot.id) : wizmoni, call, {
    signal: control.signal,
    item: (value) => {
      pieces += 1;
      view?.during(call, value);
      if (gives === 'events' && pieces >= enough) control.abort();
    },
  });
  try {
    const value = await Promise.race([given.catch((error: unknown) => (control.signal.aborted ? null : Promise.reject(error as Error))), wait(patienceOf(watch)).then(() => Promise.reject(new Error('Nothing came back.')))]);
    if (gives === 'events' || gives === 'answer') must(pieces > 0, 'Nothing came.');
    else must(gives === 'nothing' || value !== undefined, 'It gave nothing.');
    watch.gave(pieces ? `${pieces} ×` : cut(JSON.stringify(plain(value) ?? null, null, 2)));
    view?.after(call, value);
    await watch.look(GOES_ON[path] ?? 1.2);
    return pieces ? String(pieces) : undefined;
  } catch (error) {
    const { code, message } = failureOf(error);
    throw new Error(code ? `${code}: ${message}` : message, { cause: error });
  } finally {
    clearInterval(making);
    control.abort();
    view?.end();
  }
}

export function serverChecks(client: typeof Wizmoni, part: ServerPart): LabCheck[] {
  const check = inChapter({ name: part.name, about: part.about });
  return part.operations.map((operation) => check(operation.label, operation.about, (watch) => tryOut(client, part, operation, watch)));
}
