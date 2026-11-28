export type Section = 'himnario' | 'anexo' | 'ac' | 'otros'

export const CATEGORIES = [
  { key: 'alabanza_padre', label: 'Alabanza al Padre' },
  { key: 'alabanza_hijo', label: 'Alabanza al Hijo' },
  { key: 'invitacion', label: 'Invitación a la alabanza' },
  { key: 'gratitud', label: 'Gratitud' },
  { key: 'gratitud_padre', label: 'Gratitud al Padre' },
  { key: 'gratitud_hijo', label: 'Gratitud al Hijo' },
  { key: 'testimonio', label: 'Testimonio' },
  { key: 'boda', label: 'Boda' },
  { key: 'cena', label: 'Cena' },
  { key: 'bautismo', label: 'Bautismo' },
  { key: 'oracion', label: 'Oración' },
  { key: 'shabat', label: 'Shabat' },
  { key: 'diezmos', label: 'Diezmos' },
  { key: 'ofrecimiento', label: 'Ofrecimiento' },
] as const

export interface Song {
  id: string
  section: Section
  /** null para los cantos sin número ("Otros cantos") */
  number: number | null
  title: string
  categories: string[]
}

export interface TemplatePart {
  heading: string
  /** null = parte sin cantos (solo texto) */
  categoryKey: string | null
  songCount: number
  showLeader: boolean
  /** líneas que van después de los cantos */
  fixedLines: string[]
}

export interface Template {
  name: string
  /** primera línea del programa, ej. "SERVICIO MATUTINO" */
  title: string
  parts: TemplatePart[]
}

export interface ProgramPart {
  heading: string
  categoryKey: string | null
  showLeader: boolean
  leader: string
  /** null = espacio sin canto disponible */
  songs: (Song | null)[]
  fixedLines: string[]
}

export interface Program {
  title: string
  parts: ProgramPart[]
}
