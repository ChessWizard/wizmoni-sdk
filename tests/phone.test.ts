// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DEVICES, fitted } from '../src/features/bots/lab/phone';
import { forWhatsApp, written } from '../src/features/bots/lab/whatsapp-text';

const html = (text: string) => {
  const line = document.createElement('p');
  line.append(...written(text));
  return line.innerHTML;
};

describe('how WhatsApp shows a text', () => {
  it.each([
    ['*bold* and _italic_ and ~struck~', '<b>bold</b> and <i>italic</i> and <s>struck</s>'],
    ['*_both_*', '<b><i>both</i></b>'],
    ['`code *stays*`', '<code>code *stays*</code>'],
    ['```two\nlines```', '<code>two\nlines</code>'],
    ['2 * 3 * 4, snake_case_name', '2 * 3 * 4, snake_case_name'],
    ['* not bold*', '* not bold*'],
    ['see https://example.com/a?b=1.', 'see <a href="https://example.com/a?b=1">https://example.com/a?b=1</a>.'],
    ['<b>text</b>', '&lt;b&gt;text&lt;/b&gt;'],
    ['*open\nend*', '*open\nend*'],
  ])('%s', (text, expected) => expect(html(text)).toBe(expected));
});

describe('how an answer in Markdown reaches WhatsApp', () => {
  it.each([
    ['**bold** and *italic* and ~~struck~~', '*bold* and _italic_ and ~struck~'],
    ['## Title', '*Title*'],
    ['* one\n+ two', '- one\n- two'],
    ['[our page](https://example.com)', 'our page (https://example.com)'],
    ['[inside](/returns)', 'inside'],
    ['| A | B |\n|---|---|\n| 1 | 2 |', 'A · B\n1 · 2'],
    ['```\n**as it is**\n```', '```\n**as it is**\n```'],
    ['a\n\n\n\nb', 'a\n\nb'],
  ])('%s', (markdown, expected) => expect(forWhatsApp(markdown)).toBe(expected));
});

describe('the size of the phone', () => {
  const whole = (kind: keyof typeof DEVICES) => ({ width: DEVICES[kind].width + 2 * DEVICES[kind].rim, height: DEVICES[kind].height + DEVICES[kind].ends });

  it('is its own size where there is room', () => {
    expect(fitted(DEVICES.iphone, { width: 1200, height: 1200 })).toEqual({ zoom: 1, height: whole('iphone').height });
  });

  it('gives up height first, then everything gets smaller', () => {
    const lower = fitted(DEVICES.iphone, { width: 1200, height: 800 });
    expect(lower).toEqual({ zoom: 1, height: 800 });
    const small = fitted(DEVICES.iphone, { width: 1200, height: 500 });
    expect(small.zoom).toBeLessThan(1);
    expect(small.height * small.zoom).toBeLessThanOrEqual(501);
    const narrow = fitted(DEVICES.iphone, { width: 300, height: 1200 });
    expect(whole('iphone').width * narrow.zoom).toBeLessThanOrEqual(300);
  });
});
