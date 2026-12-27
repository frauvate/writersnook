# Contributing to WritersNook

Thank you for stopping by. Bug reports, ideas, comments and code are all welcome, and so are questions.

Please be kind. People here share things they care about, and sometimes their first pull request.

## Reporting a bug or suggesting an idea

[Open an issue](https://github.com/frauvate/writersnook/issues/new/choose). For a bug, say what you did, what you expected and what happened instead.

**Issues are public.** Leave out any writing you want to keep private, and never attach your `writersnook.db` file.

## Setting up

You need Git and Node.js 22.12 or later. Fork the repository, then:

```bash
git clone https://github.com/<your-username>/writersnook.git
cd writersnook
npm install
npm run dev
```

If you also write in WritersNook, keep your real work out of your experiments by pointing the app at another folder first:

```bash
# PowerShell
$env:WRITERSNOOK_DATA_DIR = "$env:TEMP\nook-test"; npm run dev

# macOS, Linux, Git Bash
WRITERSNOOK_DATA_DIR=/tmp/nook-test npm run dev
```

The app then asks where to keep its library, as it does on a first start.

To build the Windows installer, run `npm run dist`. To run the window tests against the built app, set `WRITERSNOOK_EXE` to `dist/win-unpacked/WritersNook.exe`.

## Finding your way around

| Path | Contents |
|---|---|
| `src/main/` | Window, database, file access and export |
| `src/preload/` | Bridge between the interface and the main process |
| `src/renderer/` | Interface (React) |
| `src/shared/` | Shared types |
| `tests/` | Unit tests and tests in a real window |

The interface is in English. Code comments are in Turkish. You don't need Turkish to contribute: write your comments in English, and ask if something is unclear.

## Things to keep in mind

- **Writing comes first.** Never risk losing someone's text. Show read errors instead of treating them as empty content, and don't overwrite what couldn't be read.
- **No network requests while the app runs.** Fonts and icons are bundled. No telemetry.
- **Database changes** go at the end of `src/main/db/migrations.ts`. Existing migrations are never edited.
- **Colours and fonts** come from `src/renderer/src/styles/tokens.css`. The look is plain black with dark violet accents; keep violet rare.
- **Text may be Turkish or English.** Check that `ğ ş ı İ ö ü ç` still work.

## Opening a pull request

1. Create a branch: `git checkout -b my-change`
2. Make your change. One topic per pull request is easiest to review.
3. Run the checks:
   ```bash
   npm run typecheck
   npm test
   npm run test:e2e
   ```
   The last one opens real app windows for a moment and uses temporary data, not yours.
4. Push the branch and open a pull request. Say what changed and why, and add a screenshot if it is visible.

For anything large, open an issue first so we can agree on the direction before you spend an evening on it. Unfinished work is fine as a draft pull request.

By contributing, you agree that your work is shared under the project's [license](LICENSE), which allows noncommercial use only.
