/** Goes up when an older console could no longer read the manifest. New fields and new parts do not change it. */
export const MANIFEST_FORMAT = 1;

export interface Words {
  en: string;
  tr: string;
}

export const say = (en: string, tr: string): Words => ({ en, tr });

/** An example in the other languages of a console, where there are words in it. */
export type InOther<T> = Partial<Record<Exclude<keyof Words, 'en'>, T>>;

export interface Choice {
  value: string;
  label: Words;
  hint?: Words;
}

/** `place` is a spot on the page such as `85% 40%`, `picture` the address of something to look at, `choices` several of a list. */
export type OptionKind = 'text' | 'long' | 'url' | 'flag' | 'number' | 'choice' | 'choices' | 'color' | 'list' | 'teaser' | 'place' | 'picture' | 'css' | 'code';

/** Where something can be seen: in the open chat, or only while it is closed. Left out, both show it. */
export type Seen = 'open' | 'closed';

/** Something a person can set. */
export interface Option {
  name: string;
  kind: OptionKind;
  group: string;
  label: Words;
  hint?: Words;
  choices?: Choice[];
  /** What counts when it is left out, as far as it is always the same. */
  fallback?: string | number | boolean;
  /** An example to start from. */
  sample?: string;
  sampleIn?: InOther<string>;
  unit?: 'ms' | 'hours';
  /** How it is written on the tag; null when only code can set it. */
  attribute: string | null;
  /** It only counts for these values of another option. */
  when?: { option: string; is: string[] };
  /** The console keeps it as well, so a page does not need it. */
  kept?: boolean;
  seen?: Seen;
}

export interface Group {
  id: string;
  name: Words;
}

export interface Token {
  name: string;
  variable: string;
  kind: 'color' | 'paint' | 'size' | 'number' | 'font' | 'text';
  group: string;
  label: Words;
  fallback: string;
  seen?: Seen;
}

export interface Preset {
  value: string;
  label: Words;
  launcher: string;
  shape: Record<string, string>;
  light: Record<string, string>;
  dark: Record<string, string>;
}

export interface Named {
  name: string;
  about: Words;
  /** What it gives or takes, as TypeScript writes it. */
  type?: string;
  sample?: string;
  sampleIn?: InOther<string>;
  seen?: Seen;
}

export interface PartNames {
  group: Words;
  names: string[];
}

interface PartBase {
  id: string;
  name: Words;
  about: Words;
  /** The page of the documentation, without its language. */
  guide: string;
  /** The sign a console shows for it. One that does not know the name takes the sign of the kind. */
  icon: string;
}

/** Parts that serve the same end, in the order somebody would look at them. */
export interface PartGroup {
  id: string;
  name: Words;
  about: Words;
  /** The ids of the parts. */
  parts: string[];
}

/** Something that stands on a page and is set up with options. */
export interface WidgetPart extends PartBase {
  kind: 'widget';
  use: { tag: string; create: string; define: string; component: string; element: string; settings: string; modules: { code: string; element: string; react: string } };
  /** The options that connect it, in the order they are written. */
  connection: string[];
  groups: Group[];
  options: Option[];
  theme: { option: string; prefix: string; groups: Group[]; tokens: Token[]; presets: Preset[] };
  texts: { option: string; languages: { code: string; name: string; texts: Record<string, string> }[] };
  events: Named[];
  methods: Named[];
  slots: Named[];
  cssParts: PartNames[];
  triggers: Named[];
}

/** A finished design to start from. */
export interface Face {
  id: string;
  name: Words;
  about: Words;
  /** The names of its words. They stand at its beginning as `const words = { … }`, so that they can be written in another language. */
  words: string[];
  /** Whether it stands somewhere in a page, or has one of its own. */
  place: 'part' | 'page';
  /** The same design for plain JavaScript and for React, and the CSS both use. */
  files: { code: string; react: string; css: string };
}

/** The same without a face: code of your own draws it. */
export interface HeadlessPart extends PartBase {
  kind: 'headless';
  use: { client: string; options: string; hook: string; text: string; view: string; mount: string; component: string; modules: { code: string; react: string } };
  /** The options a client is made with. */
  connection: string[];
  faces: Face[];
  /** The words of the designs in every language, by their names. */
  languages: { code: string; name: string; texts: Record<string, string> }[];
  state: Named[];
  methods: Named[];
  events: Named[];
}

export type FieldKind = 'text' | 'long' | 'number' | 'flag' | 'choice' | 'time' | 'json';

export interface Field {
  name: string;
  kind: FieldKind;
  label: Words;
  hint?: Words;
  choices?: Choice[];
  required?: boolean;
  /** Filled in when the form opens. */
  sample?: unknown;
  sampleIn?: InOther<unknown>;
  /** Different things to send, to pick one from. */
  samples?: { label: Words; value: unknown; valueIn?: InOther<unknown> }[];
}

/** One call of the client for a server. */
export interface Operation {
  id: string;
  /** The method, such as `whatsapp.send`; on the bot, or on the client itself. */
  call: string;
  on: 'bot' | 'client';
  label: Words;
  about: Words;
  scopes: string[];
  /** `read` changes nothing, `write` changes something in wizmoni, `send` reaches people outside. */
  effect: 'read' | 'write' | 'send';
  /** A name is a value of its own; a list is one object with these fields in it. */
  args: (string | string[])[];
  fields: Field[];
  /** The request it makes, for languages without a client. */
  http: { method: string; path: string; once: boolean };
  /** `list` can be read item by item, `answer` and `events` arrive piece by piece. */
  gives: 'value' | 'list' | 'answer' | 'events' | 'nothing';
  /** What the result is called in code. */
  result: string;
}

export interface Snippet {
  id: string;
  name: Words;
  about: Words;
  /** TypeScript for a server. `BOT_ID` stands for the id of the bot. */
  code: string;
}

/** Calls of a server, and what they do shown beside them. */
export interface ServerPart extends PartBase {
  kind: 'server';
  channel: 'web' | 'whatsapp' | 'slack' | 'meet' | null;
  operations: Operation[];
  snippets: Snippet[];
}

export type Part = WidgetPart | HeadlessPart | ServerPart;

/** A section of the SDK: one of the things wizmoni can do outside its console, such as its bots. */
export interface Product {
  id: string;
  /** What has to be chosen before it can be used. */
  subject: 'bot' | 'project' | null;
  name: Words;
  about: Words;
  /** The first page of its documentation, without its language. */
  guide: string;
  icon: string;
  /** What somebody might say to Claude to begin. */
  asks: Words[];
  groups: PartGroup[];
  parts: Part[];
}

export interface Manifest {
  format: typeof MANIFEST_FORMAT;
  package: string;
  version: string;
  /** What a page loads with a script tag. */
  script: string;
  /** What the simulator loads after it. */
  lab: string;
  client: { module: string; name: string; env: { apiUrl: string; secretKey: string; publishableKey: string } };
  products: Product[];
}
