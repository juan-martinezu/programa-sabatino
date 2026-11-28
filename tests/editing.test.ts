import { describe, expect, it } from 'vitest'
import { cleanTemplate, newSongs, parseCsv } from '../src/lib/editing.ts'
import { parseSongRows } from '../src/lib/importSongs.ts'
import type { Song } from '../src/lib/types.ts'

const song = (title: string, number: number): Song => ({
  id: title,
  section: 'himnario',
  number,
  title,
  categories: [],
})

describe('newSongs', () => {
  it('omite los que ya existen', () => {
    const result = newSongs([song('UNO', 1), song('Uno', 2)], [song('Uno', 1)])
    expect(result.map((s) => s.number)).toEqual([2])
  })
})

describe('cleanTemplate', () => {
  const part = {
    heading: ' A ',
    categoryKey: null,
    songCount: 3,
    showLeader: false,
    fixedLines: [' x ', ''],
  }

  it('ajusta cantidades y líneas', () => {
    const { parts } = cleanTemplate({
      name: 'n',
      title: 't',
      parts: [part, { ...part, categoryKey: 'boda', songCount: 0 }],
    })
    expect(parts[0]).toEqual({ ...part, heading: 'A', songCount: 0, fixedLines: ['x'] })
    expect(parts[1].songCount).toBe(1)
  })

  it('exige nombre y partes', () => {
    expect(() => cleanTemplate({ name: ' ', title: 't', parts: [part] })).toThrow(/nombre/)
    expect(() => cleanTemplate({ name: 'n', title: 't', parts: [] })).toThrow(/parte/)
  })
})

describe('parseCsv', () => {
  it.each([',', ';'])('lee con separador %s y comillas', (sep) => {
    const csv = ['No.', 'Titulo', 'Utilizado', 'x'].join(sep) + `\r\n1${sep}"A${sep} ""B"""${sep}0${sep}X\r\n`
    expect(parseSongRows(parseCsv('\uFEFF' + csv))).toMatchObject([
      { number: 1, title: `A${sep} "B"`, categories: ['alabanza_padre'] },
    ])
  })
})
