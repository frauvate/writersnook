/**
 * Sıra numarası = dizideki yer + 1 (PRAGMA user_version).
 * Yayınlanmış bir migration'ı asla değiştirme, sona yenisini ekle.
 */
export const migrations: string[] = [
  `CREATE TABLE projects (
     id          TEXT PRIMARY KEY,
     title       TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     created_at  TEXT NOT NULL,
     updated_at  TEXT NOT NULL,
     deleted_at  TEXT
   ) STRICT;`,

  `CREATE TABLE stories (
     id          TEXT PRIMARY KEY,
     project_id  TEXT NOT NULL REFERENCES projects(id),
     title       TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     created_at  TEXT NOT NULL,
     updated_at  TEXT NOT NULL,
     deleted_at  TEXT
   ) STRICT;
   CREATE INDEX stories_project ON stories(project_id);

   CREATE TABLE chapters (
     id          TEXT PRIMARY KEY,
     story_id    TEXT NOT NULL REFERENCES stories(id),
     title       TEXT NOT NULL DEFAULT '',
     position    INTEGER NOT NULL,
     status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'revising', 'done')),
     content     TEXT NOT NULL,
     plain_text  TEXT NOT NULL DEFAULT '',
     word_count  INTEGER NOT NULL DEFAULT 0,
     created_at  TEXT NOT NULL,
     updated_at  TEXT NOT NULL,
     deleted_at  TEXT
   ) STRICT;
   CREATE INDEX chapters_story ON chapters(story_id, position);`,

  `CREATE TABLE entries (
     id          TEXT PRIMARY KEY,
     project_id  TEXT NOT NULL REFERENCES projects(id),
     kind        TEXT NOT NULL CHECK (kind IN ('character', 'location', 'wiki')),
     title       TEXT NOT NULL DEFAULT '',
     tagline     TEXT NOT NULL DEFAULT '',
     category    TEXT NOT NULL DEFAULT '',
     parent_id   TEXT REFERENCES entries(id),
     image       TEXT,
     content     TEXT NOT NULL,
     plain_text  TEXT NOT NULL DEFAULT '',
     created_at  TEXT NOT NULL,
     updated_at  TEXT NOT NULL,
     deleted_at  TEXT
   ) STRICT;
   CREATE INDEX entries_project ON entries(project_id, kind);

   CREATE TABLE story_entries (
     story_id TEXT NOT NULL REFERENCES stories(id),
     entry_id TEXT NOT NULL REFERENCES entries(id),
     PRIMARY KEY (story_id, entry_id)
   ) STRICT, WITHOUT ROWID;
   CREATE INDEX story_entries_entry ON story_entries(entry_id);`
]
