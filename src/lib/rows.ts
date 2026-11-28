import type { Song, TemplatePart } from './types.ts'

/** Filas listas para insertar a partir de los cantos leídos del Excel. */
export function toSongRows(
  songs: Song[],
  churchId: string,
  categoryIds: ReadonlyMap<string, string>,
  newId: () => string,
) {
  const rows = songs.map((s) => ({
    id: newId(),
    church_id: churchId,
    section: s.section,
    number: s.number,
    title: s.title,
  }))
  const links = songs.flatMap((s, i) =>
    s.categories.flatMap((key) => {
      const categoryId = categoryIds.get(key)
      return categoryId
        ? [{ church_id: churchId, song_id: rows[i].id, category_id: categoryId }]
        : []
    }),
  )
  return { songs: rows, links }
}

export interface PartRecord {
  position: number
  heading: string
  song_count: number
  show_leader: boolean
  fixed_lines: string[]
  categories: { key: string } | null
}

export function toTemplatePart(row: PartRecord): TemplatePart {
  return {
    heading: row.heading,
    categoryKey: row.categories?.key ?? null,
    songCount: row.song_count,
    showLeader: row.show_leader,
    fixedLines: row.fixed_lines,
  }
}
