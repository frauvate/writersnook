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
   CREATE INDEX story_entries_entry ON story_entries(entry_id);`,

  `CREATE TABLE chapter_mentions (
     chapter_id TEXT NOT NULL REFERENCES chapters(id),
     entry_id   TEXT NOT NULL REFERENCES entries(id),
     PRIMARY KEY (chapter_id, entry_id)
   ) STRICT, WITHOUT ROWID;
   CREATE INDEX chapter_mentions_entry ON chapter_mentions(entry_id);

   CREATE TABLE entry_mentions (
     source_id TEXT NOT NULL REFERENCES entries(id),
     entry_id  TEXT NOT NULL REFERENCES entries(id),
     PRIMARY KEY (source_id, entry_id)
   ) STRICT, WITHOUT ROWID;
   CREATE INDEX entry_mentions_entry ON entry_mentions(entry_id);

   CREATE TABLE relations (
     id         TEXT PRIMARY KEY,
     from_id    TEXT NOT NULL REFERENCES entries(id),
     to_id      TEXT NOT NULL REFERENCES entries(id),
     to_label   TEXT NOT NULL,
     from_label TEXT NOT NULL,
     created_at TEXT NOT NULL,
     deleted_at TEXT,
     CHECK (from_id <> to_id)
   ) STRICT;
   CREATE INDEX relations_from ON relations(from_id);
   CREATE INDEX relations_to ON relations(to_id);`,

  `ALTER TABLE entries ADD COLUMN image_crop TEXT;
   ALTER TABLE projects ADD COLUMN image TEXT;
   ALTER TABLE projects ADD COLUMN image_crop TEXT;`,

  `ALTER TABLE chapters ADD COLUMN image TEXT;
   ALTER TABLE chapters ADD COLUMN image_crop TEXT;`,

  `CREATE TABLE notes (
     id         TEXT PRIMARY KEY,
     chapter_id TEXT REFERENCES chapters(id),
     entry_id   TEXT REFERENCES entries(id),
     story_id   TEXT REFERENCES stories(id),
     quote      TEXT NOT NULL DEFAULT '',
     body       TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     deleted_at TEXT,
     CHECK ((chapter_id IS NOT NULL) + (entry_id IS NOT NULL) + (story_id IS NOT NULL) = 1)
   ) STRICT;
   CREATE INDEX notes_chapter ON notes(chapter_id);
   CREATE INDEX notes_entry ON notes(entry_id);
   CREATE INDEX notes_story ON notes(story_id);`,

  // Arayüz İngilizceye geçti: yalnızca uygulamanın önerdiği hazır kategoriler çevrilir, elle yazılanlara dokunulmaz.
  `UPDATE entries SET category = CASE category
     WHEN 'Ana karakter' THEN 'Main character' WHEN 'Yan karakter' THEN 'Side character' WHEN 'Karşıt karakter' THEN 'Antagonist' END
   WHERE kind = 'character' AND category IN ('Ana karakter', 'Yan karakter', 'Karşıt karakter');
   UPDATE entries SET category = CASE category
     WHEN 'Bölge' THEN 'Region' WHEN 'Şehir' THEN 'City' WHEN 'Yapı' THEN 'Building' WHEN 'Oda' THEN 'Room' WHEN 'Doğa' THEN 'Nature' END
   WHERE kind = 'location' AND category IN ('Bölge', 'Şehir', 'Yapı', 'Oda', 'Doğa');
   UPDATE entries SET category = CASE category
     WHEN 'Büyü sistemi' THEN 'Magic system' WHEN 'Dil' THEN 'Language' WHEN 'Kültür' THEN 'Culture' WHEN 'Tarih' THEN 'History' END
   WHERE kind = 'wiki' AND category IN ('Büyü sistemi', 'Dil', 'Kültür', 'Tarih');`,

  // saved_at: metnin son yazıldığı an. taken_at: sürümün alındığı an. kept: seyreltmede silinmez.
  `CREATE TABLE chapter_versions (
     id         TEXT PRIMARY KEY,
     chapter_id TEXT NOT NULL REFERENCES chapters(id),
     title      TEXT NOT NULL,
     content    TEXT NOT NULL,
     word_count INTEGER NOT NULL,
     saved_at   TEXT NOT NULL,
     taken_at   TEXT NOT NULL,
     kept       INTEGER NOT NULL DEFAULT 0
   ) STRICT;
   CREATE INDEX chapter_versions_chapter ON chapter_versions(chapter_id, taken_at);`
]
