import { describe, expect, it } from 'vitest'
import { parseSongRows } from '../src/lib/importSongs.ts'

const allMarked = Array(14).fill('X')

describe('parseSongRows', () => {
  it('lee secciones, números y categorías', () => {
    const songs = parseSongRows([
      [],
      ['No. ', 'Titulo', 'Utilizado'],
      [1, 'Uno', false, null, 'X'],
      ['ANEXO', null, ...allMarked],
      [1, '  Dos ', false, 'x'],
      ['Anexo Congregacional', null, ...allMarked],
      [7, 'Tres', false],
      ['OTROS CANTOS ', null, ...allMarked],
      [null, 'Cuatro', false],
    ])
    expect(songs.map((s) => [s.section, s.number, s.title, s.categories])).toEqual([
      ['himnario', 1, 'Uno', ['alabanza_hijo']],
      ['anexo', 1, 'Dos', ['alabanza_padre']],
      ['ac', 7, 'Tres', []],
      ['otros', null, 'Cuatro', []],
    ])
  })

  it('falla si no hay encabezados', () => {
    expect(() => parseSongRows([[1, 'Uno']])).toThrow(/encabezados/)
  })
})
