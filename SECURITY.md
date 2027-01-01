# Security policy

## Supported versions

The SDK is in beta. Security fixes go into the latest release; please upgrade to it before reporting.

| Version | Supported |
|---|---|
| Latest `0.1.0-beta` release | Yes |
| Older releases | No |

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue, discussion or pull request for it.

Include what you can of:

- the version of the SDK (`VERSION`, or the first line of the script file) and of wizmoni,
- what an attacker can do, and what they need first (a page they control, a publishable key, a session),
- the steps or a proof of concept,
- how you would fix it, if you have an idea.

You can expect an acknowledgement within a few days and a fix or a plan within two weeks for confirmed issues. We will credit you in the release notes unless you prefer otherwise.

## Scope

In scope: everything in this repository and in the package, such as an answer of a bot that runs code in the page, a key or a session that reaches somebody else, or requests to an address you did not configure. Out of scope: the API itself and the console, which belong to [wizmoni](https://github.com/ChessWizard/wizmoni/blob/main/SECURITY.md), and what somebody can do with a secret key that was put into a page.

How the SDK protects a page, and what you should set up yourself, is in [Security and privacy](docs/en/03-security.md).
