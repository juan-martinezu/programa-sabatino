import { describe, expect, it } from 'vitest'
import { DEFAULT_TEMPLATES } from '../src/lib/defaultTemplates.ts'
import { formatSong, formatWhatsApp } from '../src/lib/format.ts'
import { generateProgram, pickSong, usedSongIds } from '../src/lib/generator.ts'
import { CATEGORIES, type Song, type Template } from '../src/lib/types.ts'

const song = (id: string, categories: string[], extra: Partial<Song> = {}): Song => ({
  id,
  section: 'himnario',
  number: 1,
  title: `Canto ${id}`,
  categories,
  ...extra,
})

const catalog = CATEGORIES.flatMap(({ key }) =>
  Array.from({ length: 5 }, (_, i) => song(`${key}-${i}`, [key])),
)

describe('generateProgram', () => {
  it.each(DEFAULT_TEMPLATES)('respeta orden, cantidades y categorías: $name', (template) => {
    const program = generateProgram(template, catalog)
    expect(program.parts.map((p) => p.heading)).toEqual(template.parts.map((p) => p.heading))
    program.parts.forEach((part, i) => {
      expect(part.songs).toHaveLength(template.parts[i].songCount)
      for (const s of part.songs) expect(s?.categories).toContain(part.categoryKey)
    })
  })

  it('no repite cantos y deja vacío lo que no alcanza', () => {
    const template: Template = {
      name: 't',
      title: 'T',
      parts: [
        { heading: 'A', categoryKey: 'boda', songCount: 3, showLeader: false, fixedLines: [] },
      ],
    }
    const program = generateProgram(template, [song('1', ['boda']), song('2', ['boda'])], () => 0)
    expect(program.parts[0].songs.map((s) => s?.id ?? null)).toEqual(['1', '2', null])
    expect(usedSongIds(program)).toEqual(new Set(['1', '2']))
  })

  it('pickSong excluye los usados', () => {
    const songs = [song('1', ['boda']), song('2', ['boda'])]
    expect(pickSong(songs, 'boda', new Set(['1']), () => 0)?.id).toBe('2')
    expect(pickSong(songs, 'cena', new Set())).toBeNull()
  })
})

describe('formato WhatsApp', () => {
  it('numera según la sección', () => {
    const s = (section: Song['section'], number: number | null) =>
      formatSong(song('1', [], { section, number, title: 'T' }))
    expect(s('himnario', 58)).toBe('T # 58')
    expect(s('anexo', 25)).toBe('T # 25 anexo')
    expect(s('ac', 7)).toBe('T # 7 AC')
    expect(s('otros', null)).toBe('T')
  })

  it('arma bloques con responsable, encabezado, cantos y líneas fijas', () => {
    const text = formatWhatsApp({
      title: 'SERVICIO MATUTINO',
      parts: [
        {
          heading: 'GRATITUD',
          categoryKey: 'gratitud',
          showLeader: true,
          leader: 'Obr. Ejemplo',
          songs: [song('1', [], { number: 5 }), null],
          fixedLines: ['Oración de Gratitud'],
        },
        {
          heading: 'CLAUSURA',
          categoryKey: null,
          showLeader: false,
          leader: 'no se muestra',
          songs: [],
          fixedLines: ['Oración final'],
        },
      ],
    })
    expect(text).toBe(
      'SERVICIO MATUTINO\n\nObr. Ejemplo\nGRATITUD\nCanto 1 # 5\nOración de Gratitud\n\nCLAUSURA\nOración final',
    )
  })
})
