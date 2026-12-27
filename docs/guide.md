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
- Links are kept when you rename a page. The name written in your text stays the same unless you [replace it](#renaming).

## Chapter openings

- **Add image** above the chapter title adds a wide image.
- Double-click the first letter of a paragraph to turn it into a drop cap, and again to turn it back. **Drop cap** in the top bar does the same. New chapters start with one.

## Side page

- The button at the right end of the top bar, or `Ctrl+3`, opens a second page beside the chapter. Pick a character, place or wiki page from its list.
- You can also hover over a linked name and press **Show beside**.
- The side page is for reading. Links and relationships in it open there too, and **Open page** takes you to the page itself.
- The app remembers which page you had open in each project. Notes, if there are any, sit below it.

## Focus mode

- `F11`, or the four corners in the top bar, hides everything except the chapter and fills the screen.
- `Esc` or `F11` brings everything back. So does moving the mouse and pressing **Exit focus mode**.
- Autosave, `@` links and `Ctrl+F` keep working.

## Version history

- **History** in the top bar lists earlier versions of the open chapter. Pick one to read it, then **Restore this version** to bring back its title and text.
- Restoring never loses anything: the text you had is added to the list.
- While you write, a version is kept about every ten minutes, and right away when a large piece of text disappears.
- After a week, only the last version of each day is kept, plus any saved before a large deletion or a restore.
- The chapter's image and the text of your notes are not part of a version.

## Graph

- **Graph** at the bottom of the second menu draws how characters, places, wiki pages and chapters are connected.
- Click to see an item's links, double-click to open its page. Drag to rearrange; the layout is remembered.

## Search

- **Ctrl+Shift+F** or the magnifier searches every chapter, character, place, wiki page and note. Accents are ignored: "isik" also finds "ışık".
- **Ctrl+F** searches the open page only. Enter goes to the next match, Esc closes it.

## Replace

- `Ctrl+H`, or **Replace** in the search window, replaces text in the open project: chapters, characters, places, wiki pages, story titles and summaries, and notes.
- Every match is listed first, with the new text next to it. Untick the ones you want to keep, one by one or a page at a time.
- Unlike search, accents matter here: "on" does not match "ön". Unless you tick **Match upper and lower case**, the new text follows the capitals of the word it replaces.
- **Undo** in the last step puts everything back. After you close the window, a chapter's earlier text is still in its [history](#version-history), and a full copy is under **Backups**.

### Renaming

When you change the name of a character, place or wiki page and the old name is still in your text, a line at the bottom of the window offers to replace it. **Review and replace** opens the same list, already filled in.

- If only a character's first or last name changed, only that word is replaced: "Isolde Marsh" to "Clara Marsh" replaces "Isolde".
- Endings are not adjusted. In Turkish, "Itır'ın" becomes "Ayşe'ın", so check the ones after an apostrophe.

## Notes

- Select some text and press **Note** in the top bar (Ctrl+Shift+M). With nothing selected, the note belongs to the whole page.
- A story's own page has notes at the bottom too.
- Notes left empty are removed. Deleted notes come back with **Undo** or from the trash.

## Export

- **Export** on story, chapter, character, place and wiki pages creates a Word, PDF or Markdown file. For a story you can choose which chapters to include.
- Markdown files cannot hold images, so those go into a folder next to the file, named after it.
- Notes are not included.

## Your data

Everything lives in one folder on your computer. Nothing you write is sent to the internet.

The app asks where that folder should be the first time it opens. It can be on a different disk from the app itself. If the folder you pick has other things in it, the app makes its own `WritersNook Library` folder inside. It holds:

- `writersnook.db`: everything you write
- `images`: your pictures
- `backups`: copies of the database, unless you keep them [somewhere else](#backups)

**To move it later,** open **Storage** at the bottom of the first menu and press **Change folder**. Everything is copied and checked before the app switches over. The old folder is left as it is, and you can delete it once you are happy with the new one.

**On a new computer, or after reinstalling,** choose the folder that holds your writing. The app sees the library in it and opens it.

**If the disk is not connected,** the app says so and waits instead of opening an empty library. Connect the disk and press **Try again**.

Avoid folders that OneDrive, Dropbox or similar programs sync. Syncing while the app is open can damage the database.

Removing the app does not delete your writing.

### Backups

**A second disk:** under **Storage** you can choose another folder for backups. Your images are copied there too, so that folder is enough to bring everything back. While its disk is not connected, backups are kept next to your writing and the menu tells you.

**If the disk with your writing fails:** when the app says it cannot find your writing, choose a new folder and **Start from the backup**.

The app copies its database into the backups folder once a day (the last 14 are kept), and also before a database update, before replacing text (the last 5) and before restoring a project.

**To restore a project:** open **Backups** at the bottom of the first menu, press **Restore** next to a date and choose the project. You can compare its size then and now before you confirm.

- Only that project changes. Your other projects stay as they are.
- Chapters, stories, pages and notes added since the backup move to the trash, and each chapter's current text stays in its [history](#version-history).
- The state just before is backed up first. To change your mind, restore the project again from the backup at the top of the list.
- A project you have deleted comes back too.

**If the app does not open:** close it, move `writersnook.db` and, if present, `writersnook.db-wal` and `writersnook.db-shm` to another folder, copy the backup you want to the same place and rename it `writersnook.db`. This brings back all projects.
