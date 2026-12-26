import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { TrashItem } from '../../shared/types'

/** Üst öğesi de silinmişse yalnızca üst öğe listelenir; geri gelince içindekiler de gelir. */
const LIST = `
  SELECT 'project' AS kind, id, title, NULL AS parent, deleted_at AS deletedAt
    FROM projects WHERE deleted_at IS NOT NULL
  UNION ALL
  SELECT 'story', s.id, s.title, p.title, s.deleted_at
    FROM stories s JOIN projects p ON p.id = s.project_id
    WHERE s.deleted_at IS NOT NULL AND p.deleted_at IS NULL
  UNION ALL
  SELECT 'chapter', c.id, c.title, s.title, c.deleted_at
    FROM chapters c JOIN stories s ON s.id = c.story_id JOIN projects p ON p.id = s.project_id
    WHERE c.deleted_at IS NOT NULL AND s.deleted_at IS NULL AND p.deleted_at IS NULL
  UNION ALL
  SELECT e.kind, e.id, e.title, p.title, e.deleted_at
    FROM entries e JOIN projects p ON p.id = e.project_id
    WHERE e.deleted_at IS NOT NULL AND p.deleted_at IS NULL
  UNION ALL
  SELECT 'note', n.id, substr(n.body, 1, 120), COALESCE(NULLIF(c.title, ''), s.title), n.deleted_at
    FROM notes n
    LEFT JOIN chapters c ON c.id = n.chapter_id
    JOIN stories s ON s.id = COALESCE(n.story_id, c.story_id)
    JOIN projects p ON p.id = s.project_id
    WHERE n.deleted_at IS NOT NULL AND n.body <> ''
      AND c.deleted_at IS NULL AND s.deleted_at IS NULL AND p.deleted_at IS NULL
  UNION ALL
  SELECT 'note', n.id, substr(n.body, 1, 120), e.title, n.deleted_at
    FROM notes n JOIN entries e ON e.id = n.entry_id JOIN projects p ON p.id = e.project_id
    WHERE n.deleted_at IS NOT NULL AND n.body <> '' AND e.deleted_at IS NULL AND p.deleted_at IS NULL
  ORDER BY deletedAt DESC`

const RESTORE_ENTRY = 'UPDATE entries SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL'

const RESTORE = {
  project: 'UPDATE projects SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
  story: 'UPDATE stories SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
  // Sıralama bu arada değişmiş olabilir: bölüm sona döner.
  chapter: `UPDATE chapters SET deleted_at = NULL,
              position = (SELECT MAX(position) + 1 FROM chapters x WHERE x.story_id = chapters.story_id)
            WHERE id = ? AND deleted_at IS NOT NULL`,
  note: 'UPDATE notes SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
  character: RESTORE_ENTRY,
  location: RESTORE_ENTRY,
  wiki: RESTORE_ENTRY
}

export function trashStore(db: DatabaseSync): Stores['trash'] {
  return {
    list: () => db.prepare(LIST).all().map((row) => ({ ...row }) as unknown as TrashItem),
    restore(kind, id) {
      if (!Object.hasOwn(RESTORE, kind)) throw new Error('Invalid item.')
      if (Number(db.prepare(RESTORE[kind]).run(id).changes) === 0) {
        throw new Error('This item was not found in the trash.')
      }
      return null
    }
  }
}
