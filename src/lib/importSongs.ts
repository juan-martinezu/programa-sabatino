import type { Section, Song } from './types.ts'

/** Columnas D..Q de la hoja de clasificación, en orden. */
const CATEGORY_COLUMNS = [
  'alabanza_padre',
  'alabanza_hijo',
  'invitacion',
  'gratitud',
  'gratitud_padre',
  'gratitud_hijo',
  'testimonio',
  'boda',
  'cena',
  'bautismo',
  'oracion',
  'shabat',
  'diezmos',
  'ofrecimiento',
]
const FIRST_CATEGORY_COLUMN = 3

const SECTION_MARKERS: Record<string, Section> = {
  anexo: 'anexo',
  'anexo congregacional': 'ac',
  'otros cantos': 'otros',
}

const text = (cell: unknown) => (cell == null ? '' : String(cell).trim())

/**
 * Convierte las filas de la hoja (columnas: número, título, utilizado,
 * 14 categorías marcadas con X) en cantos. Las filas "ANEXO",
 * "Anexo Congregacional" y "Otros cantos" cambian de sección.
 */
export function parseSongRows(rows: unknown[][]): Song[] {
  const header = rows.findIndex((r) => text(r[1]).toLowerCase() === 'titulo')
  if (header === -1) throw new Error('No se encontró la fila de encabezados ("Titulo")')

  const songs: Song[] = []
  let section: Section = 'himnario'

  for (const row of rows.slice(header + 1)) {
    const first = text(row[0])
    const title = text(row[1]).replace(/\s+/g, ' ')
    const marker = SECTION_MARKERS[first.toLowerCase()]
    if (marker) {
      section = marker
      continue
    }
    if (!title) continue

    const number = /^\d+$/.test(first) ? Number(first) : null
    songs.push({
      id: `s${songs.length + 1}`,
      section,
      number,
      title,
      categories: CATEGORY_COLUMNS.filter(
        (_, i) => text(row[FIRST_CATEGORY_COLUMN + i]).toUpperCase() === 'X',
      ),
    })
  }
  return songs
}
