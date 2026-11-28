import type { Song, Template } from './types.ts'

const songKey = (s: Song) => `${s.section}|${s.number}|${s.title.toLowerCase()}`

/** Los cantos de `parsed` que todavía no están en el catálogo. */
export function newSongs(parsed: Song[], existing: Song[]): Song[] {
  const known = new Set(existing.map(songKey))
  return parsed.filter((s) => !known.has(songKey(s)))
}

/** Limpia una plantilla editada. Lanza un error si le falta algo. */
export function cleanTemplate<T extends Template>(template: T): T {
  const name = template.name.trim()
  const title = template.title.trim()
  if (!name || !title) throw new Error('Falta el nombre o el título')
  if (template.parts.length === 0) throw new Error('Agrega al menos una parte')
  return {
    ...template,
    name,
    title,
    parts: template.parts.map((p) => ({
      heading: p.heading.trim(),
      categoryKey: p.categoryKey,
      songCount: p.categoryKey ? Math.min(20, Math.max(1, Math.trunc(p.songCount) || 1)) : 0,
      showLeader: p.showLeader,
      fixedLines: p.fixedLines.map((l) => l.trim()).filter(Boolean),
    })),
  }
}

/** Texto CSV (separado por coma o punto y coma) a filas. */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, '')
  const header = body.split('\n').find((l) => /titulo/i.test(l)) ?? ''
  const separator = header.split(';').length > header.split(',').length ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < body.length; i++) {
    const char = body[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (body[i + 1] === '"') cell += body[++i]
      else quoted = false
    } else if (char === '"' && cell === '') {
      quoted = true
    } else if (char === separator) {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      rows.push([...row, cell])
      row = []
      cell = ''
    } else if (char !== '\r') {
      cell += char
    }
  }
  if (cell || row.length) rows.push([...row, cell])
  return rows
}
