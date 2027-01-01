# wizmoni SDK — development instructions

## What this is

The package `@wizmoni/sdk`: it brings the features of a self-hosted [wizmoni](https://github.com/ChessWizard/wizmoni) into other software. It is made of sections, one folder beside `src/features/bots` for each feature that can be used from outside. Bots are the first section: a typed client for servers, a chat for web pages (script tag, function, custom element, React) and a demo server that lives in memory. Every version also brings a manifest and a simulator, with which the console of wizmoni shows each section, sets it up and writes the code for it.

Write about the SDK as a whole in general words (the front page, `01` to `03`), and about bots only in the pages of their section. Read `docs/en/01-start.md` first, then `docs/en/04-development.md` for the layout and the commands. The documentation is the specification; keep it true when behaviour changes.

## Hard rules

1. **Layers.** `core ← features`, and the files directly in `src` only export. `core` knows no feature. Within `bots`, `widget` and `react` use `chat`; nothing uses `widget` or `react`. `manifest`, `faces` and `lab` describe and show the others for a console; nothing else uses them, and no file a site loads contains them.
2. **No dependencies.** The package installs nothing. React is an optional peer.
3. **A page stays as it was.** Styles and elements of the chat live in its shadow tree. No globals but `Wizmoni` of the script file, no cookies, no request to any address but `apiUrl` and `sessionUrl`.
4. **Two keys.** The server client refuses to run in a page, and the chat refuses a secret key. Keys and sessions never reach an error message or the console.
5. **Text is text.** What people and bots write becomes elements through `view/markdown.ts`. `innerHTML` is never used, and only `https:`, `http:`, `mailto:` and `tel:` can be clicked.
6. **Nothing twice.** A request that sends or opens something carries an idempotency key; it is repeated only when that is safe.
7. **`src/core/api/{types,routes}.ts` are generated** from `api/openapi.json`, which is a copy of what wizmoni writes. Never edit the three by hand.
8. **No comments in the code**, except one short summary above what others import or what would surprise the next reader.
9. Every text of the chat exists in all languages of `widget/texts`. The sample shop is Acme; no real names, hosts or keys anywhere.

## Commands

```bash
npm run dev           # the gallery on http://127.0.0.1:4321
npm run check         # typecheck, lint, tests, build, packed package, size limits
npm run api:pull -- ../wizmoni/docs/openapi.json   # take over a new API
npm run docs:nav      # after adding or renaming a documentation section
npm run docs:pictures # pictures and films of the documentation, with the Chrome of this machine
```

## When you change behaviour

- Update the affected pages in both `docs/en` and `docs/tr`, then run `npm run docs:nav`. Every ```` ```ts ```` and ```` ```tsx ```` block is compiled by `tests/docs.test.ts`; names a sample takes for granted are declared in `tests/helpers/docs.d.ts`.
- Add or update tests next to the change; the suite must stay green.
- A new option, text, call or event also goes into `src/features/bots/manifest`: the console of wizmoni shows what the manifest says and nothing else. A call also needs its answer in `demo/desk.ts`. Orders and news of the simulator (`src/core/lab/protocol.ts`) only get additions; older consoles open newer versions.
- The console of wizmoni shows code for `createChat`, `<WizmoniChat>`, `sessions.create` and the script tag. Those names and options stay as they are.
- Add a line to `CHANGELOG.md` and `CHANGELOG.tr.md` for what people will notice.
- Commit, push, tag or publish only when asked.
