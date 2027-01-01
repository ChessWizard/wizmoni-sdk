<!-- nav -->
[wizmoni SDK](../../README.md) · [Documentation](README.md) · [Türkçe](../tr/04-development.md)
<!-- /nav -->

# Working on the SDK

How the code is organised, the commands, and what to change where.

## Commands

```bash
npm ci
npm run dev
```

`npm run dev` serves the gallery from the sources on http://127.0.0.1:4321; reload the page after a change. No wizmoni is needed, the gallery talks to the demo server.

| Command | What it does |
|---|---|
| `npm run typecheck`, `npm run lint`, `npm test` | The checks for every change |
| `npm run build` | Writes `dist` |
| `npm run acme` | Opens the sample shop with the chat in it, see [Acme](../../examples/README.md#acme) |
| `npm run package:check` | Installs the packed package into an empty project and uses it from there, with `import`, `require`, TypeScript and a page |
| `npm run size` | Compares the size of the files with their limits |
| `npm run check` | All of the above, as the CI does |
| `npm run api:types` | Writes the types from `api/openapi.json` |
| `npm run api:pull -- ../wizmoni/docs/openapi.json` | Takes a new description of the API, then writes the types |
| `npm run docs:nav` | Writes the navigation of these pages |
| `npm run docs:pictures` | Makes the pictures and films of the documentation, with the Chrome on your computer |
| `npm run site` | Builds the gallery into `dist-site` |

## How the code is organised

```
src/
  index.ts  chat.ts  element.ts  react.ts  demo.ts  cdn.ts   what can be imported, and nothing else
  manifest.ts  lab.ts                                        what the console of wizmoni reads
  client.ts                                                  new Wizmoni()
  core/                                                      requests, streams, errors, the generated types
    lab/                                                     the simulator: its pages, and the orders it takes
  features/
    bots/
      server/                                                ask, conversations, sessions, channels, events
      chat/                                                  the chat without a face
      widget/                                                the window: layouts, themes, words, views
      react/                                                 the component and the hook
      demo/                                                  the made-up server
      faces/                                                 designs of your own to start from
      manifest/                                              what a console can show and set
      lab/                                                   the scenes of the simulator, and the checks of a release
```

- **A section is a folder.** `bots` is the first one. What else wizmoni can do becomes a folder beside it, with the same parts, and a new entry when a page needs one: [Another section](#another-section).
- `core` knows no feature. Inside `bots`, `widget` and `react` use `chat`; nothing uses `widget` or `react`. `manifest`, `faces` and `lab` describe and show all of them, and no file a site loads contains them.
- **No dependencies.** Everything a page loads is written here, so think twice before adding one.
- The code carries no comments, only short descriptions of what others import. They show up in the editor, so write them for the person who uses the SDK.

## The API

`api/openapi.json` is a copy of the description wizmoni writes about its own API. The types and the table of routes in `src/core/api` come from it, and a test fails when they do not match. Never edit those two files by hand.

## The manifest and the simulator

The console of wizmoni has an **SDK** page on which every version can be tried, set up and taken along as finished code, section by section. It knows nothing about the SDK by itself; each version brings two files for it:

- **`dist/manifest.json`** says what this version can do: its sections with their parts, every setting with its kind, its default and its words in English and Turkish, and every call of the server with its fields and samples. It is written from `src/features/bots/manifest`.
- **`dist/cdn/lab.js`** is the simulator: the sample pages, phones and channels a version is shown on, steered through one message port. It comes from `src/core/lab` and `src/features/bots/lab`.

A site that uses the chat loads neither of them. What the manifest says appears in every console, without a new wizmoni, and `tests/manifest.test.ts` fails when it leaves out an option or a call.

### Looking at it in the console

Build it here and take it over in a checkout of wizmoni, which then shows it as the version that comes with it:

```bash
npm run build
npm run sdk:pull --prefix ../wizmoni -- ../wizmoni-sdk
```

**Check** under **SDK → Versions** does everything the manifest promises, one step after the other and in front of you: every theme, layout and language, dragging, the logo, sending, streaming, files, a lost connection, the keyboard, contrast, and every call of the server. At normal speed it takes about five minutes; **Show the result now** does the same within seconds. Then compare it with the last published version: what a site or a server may trip over is marked.

## Common changes

**A theme.** Add it to `PRESETS` in `src/features/bots/widget/theme/presets.ts` and its shapes to `styles/presets.css`. The tests check that its text can be read in light and dark. A theme that should also be chosen in the console needs its name in wizmoni first.

**A language.** Copy `src/features/bots/widget/texts/en.ts`, translate it and add it to `texts/index.ts`. TypeScript names what is missing.

**An option of the chat.** Add it to `ChatLook` in `look.ts` and to `KINDS` in `settings.ts`; from then on it works in code, as an attribute and as a React prop. Describe it in `manifest/options.ts`, so that consoles can set it. `seen` says whether it shows in the open chat or only while the chat is closed; the simulator then turns to it when somebody changes it.

**A call of the server.** Write it in `src/features/bots/server`, teach it to the demo in `demo/desk.ts`, and describe it with its fields and samples in `manifest/calls.ts`.

## Another section

The SDK is made to grow by sections. One that shows dashboards, for example, would be added like this, and nothing that is there today changes for it:

1. **Its folder.** Make `src/features/dashboards` with what it needs of `server`, `widget` and `react`. It may use `core`, and never another feature.
2. **Its place on the client.** Give `src/client.ts` a name for it, such as `wizmoni.dashboard(id)`. The requests, retries, lists, errors and events of `core` are there already. A part for pages gets an entry of its own, such as `src/dashboards.ts`, so that nobody loads what they do not use.
3. **What it says about itself.** A `manifest` like the one of `bots`, named in `src/manifest.ts`: a name, a sentence, an icon, groups of parts, examples to describe to Claude, and the page of its guide. The `id` becomes the address in the console, `/sdk/dashboards`; `versions` is taken. `subject` names what of wizmoni it is about, a bot, a project, or nothing.
4. **How it is tried.** A `lab` with its scenes and its checks, named in `src/lab.ts`, and its calls in the demo server.
5. **Its guide.** A folder `dashboards` in `docs/en` and `docs/tr`, and a group in `scripts/docs-nav.mjs`. The front page gets a line in the table of sections.

The console then shows the section beside the others: a tab, a page with its parts, a studio for each, and the code for every technology. wizmoni itself needs a change only for a new kind of `subject`, so that somebody can choose one there.

## Releasing

1. Change the version in `package.json` and `package-lock.json`, and write what is new at the top of `CHANGELOG.md` and `CHANGELOG.tr.md`.
2. Merge it, then push a tag with the same version, such as `v0.1.0`.

The release workflow runs every check, publishes to npm and writes the GitHub release with the script file and its hash. Run it again if something fails half-way: what is on npm already is left alone.

Until there is a stable version, `npm install @wizmoni/sdk` brings the newest beta. From then on a version such as `0.2.0-beta.1` waits under its own name, `npm install @wizmoni/sdk@beta`.

### Before the first release

npm lets a workflow publish only packages it already knows, so the first version goes there by hand:

1. Create the organization `wizmoni` on [npmjs.com](https://www.npmjs.com/org/create) and turn on two-factor authentication.
2. Run `npm login` and `npm publish --tag latest` in this folder. Every check runs before anything is sent. Then push the tag of this version: the workflow sees that npm has it and only writes the release on GitHub.
3. In the settings of the package, add a **Trusted publisher**: GitHub Actions, repository `ChessWizard/wizmoni-sdk`, workflow `release.yml`, with `npm publish` allowed. It has to be used within two days, so do this shortly before the next release.
4. Under **Publishing access**, choose to require two-factor authentication and disallow tokens.

From here on nobody holds a password for npm, and every version says which commit and which run it was made from.

### The gallery on the web

Every change on `main` can publish the gallery to GitHub Pages, on [chesswizard.github.io/wizmoni-sdk](https://chesswizard.github.io/wizmoni-sdk/). The front page on GitHub and on npm leads there. In the settings of the repository, choose **GitHub Actions** as the source under **Pages**, and add a variable named `GALLERY` with the value `true` under **Secrets and variables → Actions**.

<!-- foot -->
← Previous: [WhatsApp, Slack and Google Meet](bots/06-channels.md) · [Documentation](README.md)
<!-- /foot -->
