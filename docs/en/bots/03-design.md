<!-- nav -->
[wizmoni SDK](../../../README.md) · [Documentation](../README.md) · [Türkçe](../../tr/bots/03-design.md)
<!-- /nav -->

# Design

Six layouts, twelve themes, your logo and one main color cover most sites. When you want more, every color, font and size can be set on its own, and your own CSS has the last word.

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/chat-en-dark.gif"><img alt="The chat on a shop page: a question is answered, then the theme, the color and the layout change" src="../../assets/chat-en.gif"></picture>

## What wins

The look is put together in this order. A later one wins over an earlier one, and you change only what you name:

1. what is chosen in the console, under **Channels → Web chat**;
2. the options in your code, or the attributes in your HTML;
3. the variables `--wz-…` in the CSS of your page;
4. your own CSS, with `css`, `stylesheet` or `::part()`.

So a marketing team can change the theme in the console, while your code keeps the two things that must stay as they are.

## Layouts

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/layouts-en-dark.jpg"><img alt="The six layouts of the chat: bubble, popup, sidebar, bar, inline and page" src="../../assets/layouts-en.jpg"></picture>

| `layout` | What it is |
|---|---|
| `bubble` | A button in a corner that opens a window beside it |
| `popup` | A window in the middle, with the page dimmed behind it |
| `sidebar` | Along the whole side of the page |
| `bar` | A line at the edge of the page to ask from; also opens with Ctrl K or ⌘ K |
| `inline` | Inside your page, where you put it |
| `page` | A page of its own, with earlier conversations beside it |

On a phone, everything that opens fills the screen.

`inline` and `page` need a place. Give `createChat` a `target`, or put the tag where the chat belongs:

```ts
createChat({ apiUrl, bot, publishableKey, layout: 'inline', target: '#help' });
```

## Where it stands

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/place-en-dark.gif"><img alt="A lamp becomes the logo, the button goes to the middle of the right side, is dragged to the left, and the open window is moved and pulled larger" src="../../assets/place-en.gif"></picture>

In a corner, or anywhere else, and visitors can take it along if you let them:

```ts
createChat({ apiUrl, bot, publishableKey, position: '100% 55%', draggable: true, snap: 'side' });
```

| Option | What it does |
|---|---|
| `corner` | `bottom-right`, `bottom-left`, `top-right` or `top-left` |
| `position` | A place of its own instead of a corner: from the left and from the top of the page. As a share of the window, it fits every screen |
| `draggable` | People can drag it anywhere on the page, with the mouse, a finger, or Alt and the arrow keys |
| `dragPart` | What they can drag: `both`, only the `button`, or only the `window`, which they take by its header |
| `snap` | Where the button goes when they let go: `none` stays there, `side` moves to the left or right side, `edge` to the nearest of all four, `corner` to the nearest corner |
| `rememberPlace` | How long their place counts: `always`, in this `tab`, or `never` beyond this page |
| `resizable` | People can change the size of the window by pulling its free corner |

- The place somebody chose counts more than yours. **Back to its place** in the menu of the chat undoes it, and a double click on the header puts only the window back.
- On phones the open chat fills the screen, so only the button moves there.
- From your code, `chat.moveTo('20% 40%')` moves the button and `chat.moveTo('50% 10%', 'window')` the window; `null` puts them back. The event [`move`](02-web-chat.md#what-happens-in-the-chat) says where people put them.

## Your logo

Every theme has a face in its own style, and it takes part: it follows the pointer, blinks, looks at the letters while somebody types, thinks before an answer and is glad about a good rating. Your logo can take its place, also one that moves:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  avatarUrl: 'https://shop.example.com/lamp.gif',
  avatarShape: 'free',
  launcher: 'avatar',
  launcherMotion: 'float',
  theme: { launcherSize: '72px' },
});
```

| Option | What it does |
|---|---|
| `avatarUrl` | The logo, for the button, the header and every answer: PNG, JPG, WebP, AVIF or SVG, a GIF or another animated picture, or a short film as MP4 or WebM |
| `avatarBusyUrl` | Another one while the bot thinks and writes |
| `avatarShape` | `theme`, `circle`, `rounded`, `square`, or `free` for the picture alone, without a button around it |
| `avatarFit` | `cover` fills the shape, `contain` shows the picture whole |
| `launcher` | What opens the chat: `face`, `icon`, `avatar` for the logo, `pill` with the words of `launcherLabel`, or `none` for a button of your own. Left out, the theme decides |
| `launcherUrl` | Another picture for the button alone |
| `launcherMotion` | `none`, `float`, `pulse`, `bounce` or `wiggle` |

- The size of the button is `launcherSize`, a part of the [theme](#single-parts-of-a-theme).
- Who asked their device for less movement sees a GIF or a film stand still.
- Keep the file under 1 MB if you can: visitors load it before they see the button.
- A picture uploaded in the console comes from the address of your wizmoni. With a strict policy, [allow it](../03-security.md#content-security-policy).

## What is shown

| Option | What it does |
|---|---|
| `hide` | Leaves parts out: `header`, `face`, `menu`, `size`, `close`, `time`, `copy` and `badge`. In an attribute, put `\|` between them |
| `opening` | How the window appears: `grow`, `slide`, `fade` or `none` |
| `backgroundUrl` | A picture behind the messages, veiled in the color of the theme so that they stay readable |

On phones the header and the button that closes the chat always stay.

## Themes

<picture><source media="(prefers-color-scheme: dark)" srcset="../../assets/themes-en-dark.jpg"><img alt="The twelve themes: Aurora, Classic, Minimal, Midnight, Paper, Glass, Candy, Forest, Sunset, Terminal, Brutal and Contrast" src="../../assets/themes-en.jpg"></picture>

```ts
createChat({ apiUrl, bot, publishableKey, preset: 'paper', mode: 'auto', accent: '#0f766e' });
```

- **`preset`** is one of `aurora`, `classic`, `minimal`, `midnight`, `paper`, `glass`, `candy`, `forest`, `sunset`, `terminal`, `brutal` and `contrast`. Each has its own shapes, face and opening, in light and dark.
- **`mode`** is `auto`, `light` or `dark`. `auto` looks at your page: light on a light page, dark on a dark one, also when it changes.
- **`accent`** is your main color, in any form CSS knows, `var(--brand)` too. The chat works out the rest and keeps the text on it readable. For one color in the light and another in the dark, write `light-dark(#0f766e, #5eead4)`; browsers know it since 2024.

The [gallery](../../../examples/README.md#the-gallery) shows all of them with every option and writes the code for you.

## Single parts of a theme

`theme` changes one thing at a time:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  preset: 'minimal',
  theme: { font: 'Inter, sans-serif', radius: '8px', userBubble: '#1f2937', width: '440px' },
});
```

The same as attributes, with `theme-` in front and in small letters:

```html
<wizmoni-chat preset="minimal" theme-font="Inter, sans-serif" theme-user-bubble="#1f2937"></wizmoni-chat>
```

| Colors | |
|---|---|
| `accent`, `accentText` | Buttons and marks, and what stands on them |
| `background`, `canvas` | The ground of the chat. `background` is a plain color that others are mixed from; `canvas` may be a gradient or a picture |
| `text`, `muted`, `border`, `surface`, `raised` | Text, quieter text, lines, fields, and what lies above the chat |
| `header`, `headerText`, `headerEye` | The top of the window and the eyes of the face on it |
| `launcher`, `launcherText`, `eye` | The button, what stands on it, and the eyes of its face |
| `botBubble`, `botText`, `userBubble`, `userText`, `teamBubble`, `teamText` | The messages of the bot, the person and your team |
| `link`, `code`, `codeText`, `positive`, `danger`, `focus`, `backdrop` | The rest |

| Text | |
|---|---|
| `font`, `fontHeading`, `fontMono` | The fonts. Load them in your page as usual |
| `fontSize`, `lineHeight`, `headingWeight`, `letterSpacing` | How large, how airy, how bold |

| Shape and movement | Left out |
|---|---|
| `radius`, `radiusBubble`, `radiusControl`, `radiusLauncher`, `radiusEye` | By theme; around 20px |
| `borderWidth` | 1px |
| `width`, `height`, `widthLarge`, `heightLarge` | 404 × 680px; after a click on the larger button 680px and the full height |
| `launcherSize`, `offset`, `gap` | 60px, 20px from the edge, 16px between things |
| `shadow`, `launcherShadow`, `blur`, `pattern` | By theme |
| `speed`, `ease` | 1; `0` turns movement off, `2` makes it twice as slow |
| `layer` | The z-index, 2147483000 |

Who asked their system for less movement gets none, whatever `speed` says.

## From the CSS of your page

Every part is also a variable, in small letters with `--wz-` in front. They win over the options, so the design stays in your stylesheet:

```css
wizmoni-chat {
  --wz-accent: var(--brand);
  --wz-radius: 6px;
  --wz-font: inherit;
}

@media (min-width: 1200px) {
  wizmoni-chat {
    --wz-width: 460px;
  }
}
```

## Your own CSS

For everything a theme does not know, write CSS for the inside of the chat. Its parts have names that stay the same from version to version:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  css: `
    [part~="header"] { background: url("/pattern.svg"), var(--accent); }
    [part~="bot-message"] { border-left: 3px solid var(--accent); }
    [part~="send"]:hover { rotate: 45deg; }
  `,
});
```

`stylesheet: '/chat.css'` loads the same from a file. From the CSS of your page, use `::part()`:

```css
wizmoni-chat::part(title) {
  text-transform: uppercase;
}
```

| Where | Parts |
|---|---|
| Around it | `root`, `dock`, `launcher`, `badge`, `teaser`, `teaser-text`, `backdrop`, `selection` |
| The window | `panel`, `paint`, `header`, `face`, `title`, `subtitle`, `menu-button`, `size-button`, `close-button`, `menu` |
| The start | `hero`, `greeting`, `starters`, `starter` |
| The conversation | `thread`, `messages`, `row`, `message`, `author`, `actions`, `files`, `code`, `activity`, `event`, `time`, `problem`, `earlier`, `newest` |
| A message | `message` together with `user-message`, `bot-message` or `team-message` |
| Writing | `composer`, `input`, `attach`, `send`, `notice`, `privacy` |
| Other views | `history`, `conversation`, `new-conversation`, `gate`, `sign-in` |

## Your own parts

Put your own elements into the chat with the attribute `slot`:

```html
<wizmoni-chat api-url="https://wizmoni.example.com" bot="YOUR_BOT_ID" publishable-key="wzpk_YOUR_KEY">
  <img slot="launcher" src="/mascot.svg" alt="" width="60" />
  <p slot="empty">Welcome to <strong>Acme</strong>. What are you looking for?</p>
  <small slot="footer">Answers may be wrong. <a href="/help">Help center</a></small>
</wizmoni-chat>
```

| `slot` | What it does |
|---|---|
| `launcher` | Takes the place of the button that opens the chat |
| `header` | Takes the place of the face and the name in the header |
| `empty` | Takes the place of the greeting in an empty chat |
| `footer` | Adds a line under the place to write |

They are elements of your page, so your own CSS decides how they look. Until the browser knows the tag it shows them right where they stand in the page. Hide them until then; the React component does that by itself:

```css
wizmoni-chat:not(:defined) {
  display: none;
}
```

Draw single messages yourself with `renderMessage`. Return an element, or null for the usual look:

```ts
createChat({
  apiUrl,
  bot,
  publishableKey,
  renderMessage: (message) => {
    if (message.role !== 'agent') return null;
    const card = document.createElement('article');
    card.className = 'from-the-team';
    card.textContent = `${message.author}: ${message.text}`;
    return card;
  },
});
```

The element stands in your page, so your own CSS reaches it. For a chat that has nothing of this window, there is [`ChatClient`](02-web-chat.md#a-chat-you-draw-yourself).

## What you get without doing anything

- **Phones:** the window fills the screen and stays above the keyboard.
- **Keyboard and screen readers:** everything can be reached and is announced; Escape closes.
- **Right to left:** Arabic turns the whole window around.
- **Your page stays as it is:** the styles of the chat never touch your page, and those of your page never touch the chat.

<!-- foot -->
← Previous: [The chat on your site](02-web-chat.md) · [Documentation](../README.md) · Next: [React and other frameworks](04-react.md) →
<!-- /foot -->
