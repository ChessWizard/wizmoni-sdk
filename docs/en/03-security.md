<!-- nav -->
[wizmoni SDK](../../README.md) · [Documentation](README.md) · [Türkçe](../tr/03-security.md)
<!-- /nav -->

# Security and privacy

Two keys, one for the page and one for the server, decide what can go wrong. This page says which is which, and what else to set up before you go live.

## The two keys

| | Publishable key `wzpk_…` | Secret key `wzsk_…` |
|---|---|---|
| Belongs | In the page; everybody may see it | On your server, in an environment variable |
| Opens | Only the chat of the bots you chose, only on the sites you listed | What you ticked when you made it |
| If it gets out | Nothing to do | Revoke it at once and make a new one |

The SDK watches for the usual mistake: `new Wizmoni()` refuses to start in a page, `createChat()` refuses a secret key, and wizmoni refuses a secret key that comes from a browser.

- Make one key for each program, with only the permissions it needs.
- A key can be limited to bots, to the addresses of your servers and to a date.
- To change a key without a gap, make the new one first, move over, then revoke the old one.

## Who is chatting

A visitor is anonymous. The publishable key only proves which site the page is on, and a program can pretend to be a page. So treat what a visitor says as unproven, and never let a bot give out account details to somebody your server has not signed in.

A [session](bots/02-web-chat.md#people-you-have-signed-in) is the proof: your server asks for it with the secret key, for one person and one bot. It ends after an hour unless you say otherwise, a browser can use it only on the sites of your publishable key, and `sessions.revokeUser()` closes all chats of a person at once. The ready-made `sessions.handler()` only answers your own site: what another site makes a browser send is refused.

**Take the person from your own sign-in.** An address that opens a session for whatever `id` the page sends lets anybody read the conversations of everybody.

## Content-Security-Policy

With a strict policy, allow the address of wizmoni and, if you use it, the CDN:

```
script-src  'self' https://cdn.jsdelivr.net;
connect-src 'self' https://wizmoni.example.com;
img-src     'self' blob: https://wizmoni.example.com;
media-src   'self' https://wizmoni.example.com;
```

- `blob:` shows photos people send. The address of wizmoni under `img-src` is for a logo uploaded in the console, and `media-src` only for one that is a film. When your logo is on another site, add that one.
- A script written into the page itself, such as one that calls `createChat`, needs the nonce or hash of your policy, like every other. The script tag alone does not.
- Styles need nothing: the chat brings them as style sheets of its own, not as `<style>` in your page. Only Safari before 16.4 needs a nonce; give it as `nonce` or, on the script tag, as the usual attribute.
- The chat uses no `eval` and no frames.

## The script file

The address with `@latest` always loads the newest version. For a site in production, fix the version and let the browser check the file:

```html
<script
  async
  src="https://cdn.jsdelivr.net/npm/@wizmoni/sdk@0.1.0-beta.1/dist/cdn/chat.js"
  integrity="sha384-THE_HASH_FROM_THE_RELEASE"
  crossorigin="anonymous"
  data-api-url="https://wizmoni.example.com"
  data-bot="YOUR_BOT_ID"
  data-publishable-key="wzpk_YOUR_KEY"
></script>
```

Every [release](https://github.com/ChessWizard/wizmoni-sdk/releases) shows the hash of its file.

### Hosting it yourself

The file needs nothing else, so it can lie on your own server, and nothing is loaded from anywhere but you and your wizmoni:

```bash
npm install @wizmoni/sdk
cp node_modules/@wizmoni/sdk/dist/cdn/chat.js public/
```

```html
<script async src="/chat.js" data-api-url="https://wizmoni.example.com" data-bot="YOUR_BOT_ID" data-publishable-key="wzpk_YOUR_KEY"></script>
```

It is also attached to every release.

## What is kept, and where

| Where | What |
|---|---|
| wizmoni, on your own server | Conversations and files |
| The browser, `localStorage` | The key of an anonymous visitor to their own chat, the last conversation, and where they dragged the chat |
| The browser, `sessionStorage` | The look of the chat, so that it is there at once on the next page |

- Nothing is kept before somebody writes, except the look of the chat and, after a drag, its place.
- With `remember: false` everything ends with the tab. `client.signOut()` closes the chat and removes it from the browser.
- There are no cookies, no counting and no calls to anybody but your wizmoni.
- The bot is told the address of the page the person is on, without what follows the `?`. `page: false` keeps that back too.
- `privacyUrl` shows a link to your privacy notice under the place to write.
- To delete somebody's data, call `bot.contacts.delete(id)` ([Deleting a person](bots/05-server.md#deleting-a-person)). The owner of the bot also decides how long conversations are kept at all, and `bot.storage` shows it.

## What the bot writes

Answers are Markdown, and the chat turns them into elements itself; HTML in an answer stays text. Links work only for `https:`, `http:`, `mailto:` and `tel:`. Those to other sites open in a new tab and do not say where the person came from, and pictures in an answer become links, so that no other server learns who reads it. When you draw messages yourself, keep it that way: use `MarkdownView` or, in React, `MessageText`, and never put `item.text` into `innerHTML`.

## Reporting a problem

Please report a weakness [in private](../../SECURITY.md).

<!-- foot -->
← Previous: [On your server](02-server.md) · [Documentation](README.md) · Next: [Bots](bots/01-overview.md) →
<!-- /foot -->
