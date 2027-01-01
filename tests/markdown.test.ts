// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { MarkdownView, blocksOf, settleTail, writePlain } from '../src/features/bots/widget/view/markdown';

const words = { copy: 'Copy', copied: 'Copied' };

function html(text: string): string {
  const view = new MarkdownView(undefined, () => words);
  view.write(text);
  return view.element.innerHTML.replace(/<svg.*?<\/svg>/g, '');
}

describe('Markdown', () => {
  it.each([
    ['Two **or** *three* ~~five~~ days', '<p>Two <strong>or</strong> <em>three</em> <del>five</del> days</p>'],
    ['**bold with *italic* in it**', '<p><strong>bold with <em>italic</em> in it</strong></p>'],
    ['one\ntwo', '<p>one<br>two</p>'],
    ['snake_case_name and 2 * 3 * 4', '<p>snake_case_name and 2 * 3 * 4</p>'],
    ['\\*not bold\\*', '<p>*not bold*</p>'],
    ['run `npm i` or ``a`b``', '<p>run <code>npm i</code> or <code>a`b</code></p>'],
    ['# Title\ntext', '<h3>Title</h3><p>text</p>'],
    ['a\n\n---\n\nb', '<p>a</p><hr><p>b</p>'],
    ['> said\n> twice', '<blockquote><p>said<br>twice</p></blockquote>'],
    ['- one\n- two\n  - deep\n- three', '<ul><li>one</li><li>two<ul><li>deep</li></ul></li><li>three</li></ul>'],
    ['3. three\n4. four', '<ol start="3"><li>three</li><li>four</li></ol>'],
    ['- [x] done\n- [ ] open', '<ul><li class="task"><input type="checkbox" disabled="" checked="">done</li><li class="task"><input type="checkbox" disabled="">open</li></ul>'],
    ['1. one\n\n   more of one\n2. two', '<ol><li>one<p>more of one</p></li><li>two</li></ol>'],
  ])('%j', (text, expected) => {
    expect(html(text)).toBe(expected);
  });

  it('draws tables', () => {
    expect(html('| Step | When |\n|:--|--:|\n| Packed | 08:10 |\n| `a\\|b` | |')).toBe('<div class="table" tabindex="0"><table><thead><tr><th>Step</th><th data-align="end">When</th></tr></thead><tbody><tr><td>Packed</td><td data-align="end">08:10</td></tr><tr><td><code>a|b</code></td><td data-align="end"></td></tr></tbody></table></div>');
  });

  it('keeps code as it is and copies it', async () => {
    const view = new MarkdownView(undefined, () => words);
    view.write('```js\nconst a = "<b>";\n\n// **no**\n```');
    expect(view.element.querySelector('pre code')?.textContent).toBe('const a = "<b>";\n\n// **no**');
    expect(view.element.querySelector('.code-head span')?.textContent).toBe('js');
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    view.element.querySelector('button')?.click();
    expect(writeText).toHaveBeenCalledWith('const a = "<b>";\n\n// **no**');
    await vi.waitFor(() => expect(view.element.querySelector('button')?.getAttribute('aria-label')).toBe('Copied'));
  });

  it('writes into an element of yours, with the plain tags every highlighter knows', () => {
    const place = document.createElement('section');
    const view = new MarkdownView(place);
    view.write('Run this:\n\n```js\ngo();\n```');
    expect(place.innerHTML).toBe('<p>Run this:</p><pre tabindex="0"><code class="language-js">go();</code></pre>');
    view.write('Run this:\n\n```\ngo();\n```');
    expect(place.innerHTML).toBe('<p>Run this:</p><pre tabindex="0"><code>go();</code></pre>');
  });

  it('opens links of other sites in a new tab and tells them nothing', () => {
    const view = new MarkdownView(undefined, () => words);
    view.write('[docs](https://example.com/a "t") https://example.com/b. <mailto:a@b.test> [here](/orders)');
    const links = [...view.element.querySelectorAll('a')];
    expect(links.map((link) => [link.textContent, link.getAttribute('href'), link.target, link.rel])).toEqual([
      ['docs', 'https://example.com/a', '_blank', 'noopener noreferrer nofollow'],
      ['example.com/b', 'https://example.com/b', '_blank', 'noopener noreferrer nofollow'],
      ['a@b.test', 'mailto:a@b.test', '_blank', 'noopener noreferrer nofollow'],
      ['here', 'http://localhost:3000/orders', '', ''],
    ]);
  });

  it('never runs anything and never loads a picture by itself', () => {
    const hostile = [
      '<img src=x onerror=alert(1)><script>alert(1)</script>',
      '[x](javascript:alert(1)) [y](data:text/html,<b>) [z](vbscript:x) [w](//evil.example)',
      '![secret](https://evil.example/p.png?q=secret)',
      '<javascript:alert(1)>',
      '[a](https://example.com" onclick="alert(1))',
    ].join('\n\n');
    const view = new MarkdownView(undefined, () => words);
    view.write(hostile);
    expect(view.element.querySelectorAll('img, script, iframe, [onclick], [onerror]')).toHaveLength(0);
    expect([...view.element.querySelectorAll('a')].map((link) => new URL(link.href).protocol)).not.toContain('javascript:');
    expect(view.element.textContent).toContain('<img src=x onerror=alert(1)>');
    expect([...view.element.querySelectorAll('a')].map((link) => link.textContent)).toContain('secret');
  });

  it('stays quick with text made to be slow', () => {
    const started = performance.now();
    for (const text of ['['.repeat(8_000), '*a'.repeat(4_000), '`a'.repeat(4_000), '> '.repeat(4_000), `${'- '.repeat(2_000)}x`, '![](('.repeat(2_000), '**'.repeat(4_000), 'http://'.repeat(1_500), '|'.repeat(4_000), '_a_'.repeat(3_000)]) html(text);
    expect(performance.now() - started).toBeLessThan(3_000);
  });
});

describe('a text that is still arriving', () => {
  it.each([
    ['Two **or thr', 'Two **or thr**'],
    ['Two **', 'Two '],
    ['run `npm', 'run `npm`'],
    ['see [the gui', 'see the gui'],
    ['see [the guide](https://exam', 'see the guide'],
    ['a\n\n| Step | Wh', 'a\n\n'],
    ['list:\n\n- one\n- ', 'list:\n\n- one'],
    ['```js\nconst **a', '```js\nconst **a'],
  ])('%j shows no half-written marks', (text, expected) => {
    expect(settleTail(text)).toBe(expected);
  });

  it('only writes what changed', () => {
    const view = new MarkdownView(undefined, () => words);
    view.write('First **one**.\n\nSec', true);
    const first = view.element.children[0];
    view.write('First **one**.\n\nSecond.\n\n- a', true);
    expect(view.element.children[0]).toBe(first);
    expect(view.element.children).toHaveLength(3);
    view.write('Other', true);
    expect(view.element.innerHTML).toBe('<p>Other</p>');
  });

  it('cuts a text into its parts', () => {
    expect(blocksOf('a\nb\n\n- c\n- d\n\n```\nx\n\ny\n```\n# e')).toEqual(['a\nb', '- c\n- d', '```\nx\n\ny\n```', '# e']);
  });
});

describe('the words of a person', () => {
  it('stay as they are, except that links can be clicked', () => {
    const box = document.createElement('p');
    writePlain('**no** <b>x</b> https://example.com/a, ok', box);
    expect(box.innerHTML).toBe('**no** &lt;b&gt;x&lt;/b&gt; <a href="https://example.com/a" target="_blank" rel="noopener noreferrer nofollow" title="example.com">https://example.com/a</a>, ok');
  });
});
