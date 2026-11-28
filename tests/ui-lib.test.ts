import { describe, expect, it } from 'vitest'
import { nextSaturday } from '../src/lib/dates.ts'
import { DEFAULT_TEMPLATES } from '../src/lib/defaultTemplates.ts'
import { toPartRows, toSongRows, toTemplatePart } from '../src/lib/rows.ts'
import { searchSongs } from '../src/lib/search.ts'
import { CATEGORIES, type Song } from '../src/lib/types.ts'

const song = (id: string, title: string, number: number, categories: string[] = []): Song => ({
  id,
  section: 'himnario',
  number,
  title,
  categories,
})

describe('searchSongs', () => {
  const songs = [
    song('1', 'Canción Uno', 5),
    song('2', 'Otra canción', 12, ['boda']),
    song('3', 'Tres', 50),
  ]
  const ids = (q: string, category: string | null = null) =>
    searchSongs(songs, q, category).map((s) => s.id)

  it('ignora tildes y pone primero la categoría', () => {
    expect(ids('cancion', 'boda')).toEqual(['2', '1'])
  })
  it('busca el número exacto', () => {
    expect(ids('5')).toEqual(['1'])
  })
  it('sin texto muestra solo la categoría', () => {
    expect(ids('', 'boda')).toEqual(['2'])
  })
})

describe('nextSaturday', () => {
  it('devuelve el sábado siguiente o el mismo día', () => {
    expect(nextSaturday(new Date(2026, 10, 27, 23, 30))).toBe('2026-11-28')
    expect(nextSaturday(new Date(2026, 10, 28))).toBe('2026-11-28')
    expect(nextSaturday(new Date(2026, 10, 29))).toBe('2026-12-05')
  })
})

describe('filas de la base de datos', () => {
  const categories = new Map(CATEGORIES.map((c) => [c.key as string, `id-${c.key}`]))

  it('enlaza cada canto con sus categorías', () => {
    let n = 0
    const rows = toSongRows(
      [song('a', 'A', 1, ['boda', 'cena']), song('b', 'B', 2)],
      'igl',
      categories,
      () => `u${++n}`,
    )
    expect(rows.songs.map((s) => s.id)).toEqual(['u1', 'u2'])
    expect(rows.links.map((l) => [l.song_id, l.category_id])).toEqual([
      ['u1', 'id-boda'],
      ['u1', 'id-cena'],
    ])
  })

  it('una plantilla se guarda y se lee igual', () => {
    const template = DEFAULT_TEMPLATES[0]
    const parts = toPartRows(template, 'igl', 'tpl', categories).map(({ category_id, ...row }) =>
      toTemplatePart({
        ...row,
        categories: category_id ? { key: category_id.replace('id-', '') } : null,
      }),
    )
    expect(parts).toEqual(template.parts)
  })
})
