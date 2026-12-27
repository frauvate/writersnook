<div align="center">

# WritersNook

**A dark, quiet desk for your stories.**

A desktop app for writing chapters and keeping track of the characters, places and secrets behind them.<br>
Everything you write stays on your own computer.

[![License: PolyForm Noncommercial](https://img.shields.io/badge/license-noncommercial-451d6e?style=flat-square&labelColor=0f0618)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-65309c?style=flat-square&labelColor=0f0618)](CONTRIBUTING.md)
[![Built with Electron](https://img.shields.io/badge/built_with-Electron-8556b8?style=flat-square&labelColor=0f0618)](https://www.electronjs.org)

[Features](#features) · [Getting started](#getting-started) · [Guide](docs/guide.md) · [Contributing](#contributing)

<img src="docs/screenshots/library.png" alt="The library: four books with dark violet covers and handwritten titles" width="820">

</div>

## Hello, and welcome in

Stories get complicated. Someone's eyes change colour in chapter nine, a village moves two valleys north, and nobody remembers who had the key.

WritersNook keeps the writing and the world behind it in one place. Type `@` in a chapter to link a character, hover over the name to remember who they are, and open the graph to see how everyone is tangled together. No account, no cloud, no tracking.

It is a small personal project, built for one writer's desk and shared in case it suits yours too.

## Features

### Write without the clutter

Bold, italics, headings, quotes, scene breaks and drop caps, with autosave and a quiet word count in the corner. Leave margin notes for your future self; they never end up in the exported book.

<img src="docs/screenshots/writing.png" alt="A chapter open in the editor, with a margin note beside it" width="820">

### Remember who is who

Link characters, places and wiki pages from your text. Hover for a preview, Ctrl+click to open the page. Rename someone later and the links still hold.

<img src="docs/screenshots/preview.png" alt="A preview card for the character Isolde, opened from her name in the text" width="820">

### Keep them beside you

Open a character, place or wiki page next to the chapter and glance at it while you write. When you would rather see nothing at all, focus mode hides everything but the page.

### Give everyone a face

Add your own pictures, or keep the drawings the app gives each page. Your pictures rest in black and white and show their colours when you point at them.

<img src="docs/screenshots/characters.png" alt="The character gallery with violet silhouettes under gothic arches" width="820">

### See the whole web

The graph draws the ties between characters, places, wiki pages and chapters. Pick one to see only what touches it.

<img src="docs/screenshots/graph.png" alt="The graph with one character selected and their connections highlighted" width="820">

### And also

- Several projects, each with its own stories, sharing one cast and one world
- A wiki for magic systems, languages, cultures and history
- Search and replace across everything you have written, with a preview before anything changes
- Rename a character or place, and the app offers to update the name in your text
- Version history for every chapter, so an old draft is never far away
- Export to Word, PDF and Markdown
- Daily backups, with a way to bring back a single project from inside the app, and a trash you can restore from

The [guide](docs/guide.md) covers all of it, shortcuts included.

## Getting started

### Windows

**[Download WritersNook for Windows](https://github.com/frauvate/writersnook/releases/latest/download/WritersNook-Setup.exe)** (64-bit, about 110 MB)

Open the file and choose where to install the app. The first time it starts, it asks where to keep your writing.

The installer is not signed, so Windows may say the publisher is unknown. If it does, choose **More info**, then **Run anyway**. To update, install the new version over the old one. Your writing is not touched.

### macOS

There is no ready-made app yet, so you run it from the source code. With [Homebrew](https://brew.sh) installed, open Terminal and run:

```bash
brew install git node
git clone https://github.com/frauvate/writersnook.git
cd writersnook
npm install
npm start
```

### Linux

You need Git and [Node.js](https://nodejs.org/en/download) 22.12 or later. The version in your distribution may be older, so check with `node --version`. Then:

```bash
git clone https://github.com/frauvate/writersnook.git
cd writersnook
npm install
npm start
```

On both, `npm install` also downloads Electron, which is over 100 MB. After that, `npm start` in the same folder opens the app. To update, close it and run `git pull` and `npm install` there.

> [!NOTE]
> WritersNook is developed and tested on Windows. It may well run on macOS and Linux, but nobody has checked yet. If you try it, [tell us how it went](https://github.com/frauvate/writersnook/issues).

## Your words are yours

Your writing lives in a folder you choose, on any disk in your computer, and the app never sends it anywhere. That also means nobody else has a copy. If you have a second disk, let the app keep its backups there. The guide explains [where it is and how to restore a backup](docs/guide.md#your-data).

## What's next

Missing something? [Open an issue](https://github.com/frauvate/writersnook/issues/new/choose) and tell us about it.

## Contributing

You are welcome here, whether you write code, stories or both.

- **Found a bug or have an idea?** [Open an issue](https://github.com/frauvate/writersnook/issues/new/choose). Rough notes are fine.
- **Have an opinion?** Comment on any issue or pull request. How you actually write is useful to know.
- **Want to change something?** Pull requests are welcome, small ones especially. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to get set up.

First pull request ever? This is a fine place for it. Ask if you get stuck.

## Built with

[Electron](https://www.electronjs.org), [React](https://react.dev), [TypeScript](https://www.typescriptlang.org), [TipTap](https://tiptap.dev) and SQLite. Set in STIX Two Text, Grenze Gotisch, Italianno and Monsieur La Doulaise.

## License

[PolyForm Noncommercial 1.0.0](LICENSE). In short: use it, change it and share it freely for personal and other noncommercial purposes. Commercial use of the app or its code is not allowed.

The packages it is built on keep their own licenses, listed in `THIRD-PARTY-LICENSES.txt` in the installed app's folder.

This is about the software. The stories you write with it belong to you alone.
