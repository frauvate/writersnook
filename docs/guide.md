# Using WritersNook

Every feature in a bit more detail. New here? Start with the [README](../README.md).

## Menus

- Projects are on the far left. Next to them are the open project's stories, chapters, characters, places and wiki.
- The two buttons at the left of the top bar, or `Ctrl+1` and `Ctrl+2`, show and hide the menus.

## Images

- **Cover** under a project in the library, or the image itself on a page, adds or edits an image.
- Cropping never changes the original file, so you can adjust the frame later.

## Linking in your text

- Type `@`, start the name, then pick with the arrow keys and Enter.
- To link words you have already written, select them and press **Link**.
- Hover over a link for a preview, Ctrl+click to open its page.
- Renaming a page does not change your text, and the link is kept.

## Chapter openings

- **Add image** above the chapter title adds a wide image.
- Double-click the first letter of a paragraph to turn it into a drop cap, and again to turn it back. **Drop cap** in the top bar does the same. New chapters start with one.

## Graph

- **Graph** at the bottom of the second menu draws how characters, places, wiki pages and chapters are connected.
- Click to see an item's links, double-click to open its page. Drag to rearrange; the layout is remembered.

## Search

- **Ctrl+Shift+F** or the magnifier searches every chapter, character, place, wiki page and note. Accents are ignored: "isik" also finds "ışık".
- **Ctrl+F** searches the open page only. Enter goes to the next match, Esc closes it.

## Notes

- Select some text and press **Note** in the top bar (Ctrl+Shift+M). With nothing selected, the note belongs to the whole page.
- A story's own page has notes at the bottom too.
- Notes left empty are removed. Deleted notes come back with **Undo** or from the trash.

## Export

- **Export** on story, chapter, character, place and wiki pages creates a Word or PDF file. For a story you can choose which chapters to include.
- Notes are not included.

## Your data

Everything lives in a single SQLite file. Nothing you write is sent to the internet.

When you run it from the source code, the file is `writersnook.db` in:

| System | Folder |
|---|---|
| Windows | `%APPDATA%\WritersNook-dev` |
| macOS | `~/Library/Application Support/WritersNook-dev` |
| Linux | `~/.config/WritersNook-dev` |

The installed app, once there is an installer, will use a folder named `WritersNook` instead.

Images are copied to the `images` folder next to it. The daily backup does **not** include that folder, but the app never deletes an image from it. When moving to another computer, copy the database and both folders together.

The `backups` folder holds daily copies (`gunluk-*.db`, last 14 days) and copies made before database updates.

**To restore a backup:** close the app, move `writersnook.db` and, if present, `writersnook.db-wal` and `writersnook.db-shm` to another folder, copy the backup you want to the same place and rename it `writersnook.db`.
