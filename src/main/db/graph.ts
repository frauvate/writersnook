import type { DatabaseSync } from 'node:sqlite'
import type { Stores } from '../../shared/api'
import type { GraphData } from '../../shared/types'

export function graphStore(db: DatabaseSync): Stores['graph'] {
  const all = (sql: string, projectId: string) => db.prepare(sql).all({ project: projectId }).map((row) => ({ ...row }))

  return {
    get(projectId) {
      return {
        chapters: all(
          `SELECT c.id, c.title, c.story_id AS storyId, s.title AS storyTitle,
                  row_number() OVER (PARTITION BY c.story_id ORDER BY c.position) AS number
           FROM chapters c JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
           WHERE s.project_id = :project AND c.deleted_at IS NULL
           ORDER BY s.created_at, s.rowid, c.position`,
          projectId
        ),
        mentions: all(
          `SELECT m.chapter_id AS source, m.entry_id AS target FROM chapter_mentions m
             JOIN chapters c ON c.id = m.chapter_id AND c.deleted_at IS NULL
             JOIN stories s ON s.id = c.story_id AND s.deleted_at IS NULL
             JOIN entries e ON e.id = m.entry_id AND e.deleted_at IS NULL
             WHERE e.project_id = :project
           UNION ALL
           SELECT m.source_id, m.entry_id FROM entry_mentions m
             JOIN entries a ON a.id = m.source_id AND a.deleted_at IS NULL
             JOIN entries b ON b.id = m.entry_id AND b.deleted_at IS NULL
             WHERE a.project_id = :project`,
          projectId
        ),
        relations: all(
          `SELECT r.from_id AS source, r.to_id AS target, r.to_label AS targetLabel, r.from_label AS sourceLabel
           FROM relations r
             JOIN entries a ON a.id = r.from_id AND a.deleted_at IS NULL
             JOIN entries b ON b.id = r.to_id AND b.deleted_at IS NULL
           WHERE a.project_id = :project AND r.deleted_at IS NULL
           ORDER BY r.created_at, r.rowid`,
          projectId
        )
      } as unknown as GraphData
    }
  }
}
