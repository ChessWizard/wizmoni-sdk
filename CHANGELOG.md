# Changelog

What each version brings, newest first. Install one with `npm install @wizmoni/sdk@<version>`.

[Türkçe](CHANGELOG.tr.md)

## 0.1.0-beta.1

The first version: what wizmoni can do, inside your own product. It is made of sections, and **Bots** are the first ([Getting started](docs/en/01-start.md)). It needs wizmoni 0.1.0-beta.20 or newer.

### New

- **A chat for your site** — with a script tag, from npm or as a React component. It streams answers, takes photos and files, remembers the person, follows the page and brings in your team ([The chat on your site](docs/en/bots/02-web-chat.md)).
- **Your design** — twelve themes in light and dark, six layouts, and every color, font and size as an option, an attribute or in your own CSS ([Design](docs/en/bots/03-design.md)).
- **Any place on the page** — in a corner or wherever you put it. Visitors can drag the button and the window and change the size of the window, if you let them ([Where it stands](docs/en/bots/03-design.md#where-it-stands)).
- **Your logo, also a moving one** — a picture, a GIF or a short film for the button, the header and every answer, with its own shape, size and movement ([Your logo](docs/en/bots/03-design.md#your-logo)).
- **A chat you draw yourself** — `ChatClient` and the React hook `useChat()` bring the logic without the window, `MarkdownView` and `MessageText` the text of the answers ([A chat you draw yourself](docs/en/bots/02-web-chat.md#a-chat-you-draw-yourself)).
- **A client for your server** — one client for every section, with lists, events and errors that work the same everywhere. For bots: ask one, at once or word by word; read, answer, hand over and close conversations; and follow what happens as it happens ([On your server](docs/en/02-server.md)).
- **Your own copy, and how long things are kept** — read whole conversations with every message in one go, hear what was deleted, delete everything about a person, and set how long the bot keeps conversations and in which database ([Your own copy](docs/en/bots/05-server.md#your-own-copy)).
- **WhatsApp, Slack and Google Meet** — messages, buttons, lists and templates; notices and tickets; meetings with their notes and action items ([WhatsApp, Slack and Google Meet](docs/en/bots/06-channels.md)).
- **Signed-in people** — your server opens a session for whoever is signed in on your site ([People you have signed in](docs/en/bots/02-web-chat.md#people-you-have-signed-in)).
- **A whole shop to learn from** — Acme shows the chat, signed-in customers and a back office at work, by itself or with your own bot ([Acme](examples/README.md#acme)).
- **A demo server** — a chat that answers without wizmoni, for designing and for your own tests ([Try it without wizmoni](docs/en/01-start.md#try-it-without-wizmoni)), and a whole made-up wizmoni to test your server code against ([In your tests](docs/en/02-server.md#in-your-tests)).
- **Made to be tried in wizmoni** — every version says what it can do and brings its own simulator. The **SDK** page of the console shows it section by section, sets it up, checks it and writes the code for your site or server ([The manifest and the simulator](docs/en/04-development.md#the-manifest-and-the-simulator)).
