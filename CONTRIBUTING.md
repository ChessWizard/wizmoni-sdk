# Contributing to the wizmoni SDK

Thank you for wanting to make the SDK better. Bug reports, ideas, documentation fixes, translations and code are all welcome.

## Ways to help

- **Try it and tell us what broke.** A clear [bug report](https://github.com/ChessWizard/wizmoni-sdk/issues/new?template=bug_report.yml) with the version, the browser or runtime and the steps is the most useful contribution there is.
- **Ask and answer questions** in the [Discussions](https://github.com/ChessWizard/wizmoni/discussions) of wizmoni.
- **Propose a feature**, or a whole new section, with a [feature request](https://github.com/ChessWizard/wizmoni-sdk/issues/new?template=feature_request.yml): describe the problem first, then the change you have in mind.
- **Add a language, a theme or an example.** The [development guide](docs/en/04-development.md#common-changes) says where each one goes.
- **Improve the documentation.** Every page exists in English (`docs/en`) and Turkish (`docs/tr`); a fix in one language is welcome even if you cannot write the other.

Something the API cannot do yet belongs to [wizmoni](https://github.com/ChessWizard/wizmoni/issues/new/choose), where the API lives.

## Getting started

You need Node.js 22.12 or newer and Git. No wizmoni is needed: the gallery and the tests talk to servers that live in memory.

```bash
git clone https://github.com/ChessWizard/wizmoni-sdk.git && cd wizmoni-sdk
npm ci
npm run dev
```

The gallery opens on http://127.0.0.1:4321. How the code is laid out is in [Working on the SDK](docs/en/04-development.md).

## Before you open a pull request

```bash
npm run check
```

It runs the type check, the linter, the tests, the build, the check of the packed package and the size limits. The CI workflow does the same on every pull request.

- Keep a pull request to one change, and describe what it changes for the person using the SDK.
- What others import is a promise. Add freely; rename or remove only with a line in the changelog that says what to write instead.
- No new dependencies in the package, please. Tools for building and testing are fine.
- Every text a person reads in the chat goes through `src/features/bots/widget/texts`, in all languages.
- A change people will notice gets a line in `CHANGELOG.md` and `CHANGELOG.tr.md` under the next version.
- Never commit keys, real hostnames or data from your own systems; the sample shop is called Acme.

## Reporting security issues

Please do not open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).

## License

By contributing you agree that your contribution is licensed under the [Apache License 2.0](LICENSE), the license of the project.
