import type { Face } from '../../../core/manifest';
import { say } from '../../../core/manifest';
import answerCss from './answer/chat.css?raw';
import answerCode from './answer/plain.js?raw';
import answerReact from './answer/chat.tsx?raw';
import deskCss from './desk/chat.css?raw';
import deskCode from './desk/plain.js?raw';
import deskReact from './desk/chat.tsx?raw';
import threadCss from './thread/chat.css?raw';
import threadCode from './thread/plain.js?raw';
import threadReact from './thread/chat.tsx?raw';

const WORDS = /^const words = \{\n([\s\S]*?)^\};$/m;

/** The names of the words a design begins with, in the order it has them. */
const wordsIn = (code: string) => [...(WORDS.exec(code)?.[1] ?? '').matchAll(/^ {2}(\w+):/gm)].map((found) => found[1] as string);

const face = (id: string, name: Face['name'], about: Face['about'], files: Face['files'], place: Face['place'] = 'part'): Face => ({ id, name, about, words: wordsIn(files.code), place, files });

/** Finished designs to start from, each one for plain JavaScript and for React. They look the same and share their CSS. */
export const FACES: Face[] = [
  face('thread', say('A plain conversation', 'Sade konuşma'), say('Messages, a field and a button. The shortest way to a chat of your own.', 'Mesajlar, bir alan ve bir düğme. Kendi sohbetinize giden en kısa yol.'), { code: threadCode, react: threadReact, css: threadCss }),
  face('answer', say('Question and answer', 'Soru ve cevap'), say('One large field and the answer under it, as in a search.', 'Büyük bir alan ve altında cevap; arama kutusu gibi.'), { code: answerCode, react: answerReact, css: answerCss }),
  face('desk', say('With earlier conversations', 'Önceki konuşmalarla'), say('A list on the left, the conversation on the right, for a page of its own.', 'Solda liste, sağda konuşma; kendi sayfası için.'), { code: deskCode, react: deskReact, css: deskCss }, 'page'),
];
