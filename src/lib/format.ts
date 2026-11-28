import type { Program, Song } from './types.ts'

/** "Título # 58", "Título # 25 anexo", "Título # 7 AC" */
export function formatSong(song: Song): string {
  if (song.number === null) return song.title
  const suffix = { anexo: ' anexo', ac: ' AC', himnario: '', otros: '' }[song.section]
  return `${song.title} # ${song.number}${suffix}`
}

/** Texto plano listo para pegar en WhatsApp. */
export function formatWhatsApp(program: Program): string {
  const blocks = program.parts.map((part) =>
    [
      part.showLeader ? part.leader.trim() : '',
      part.heading,
      ...part.songs.flatMap((s) => (s ? [formatSong(s)] : [])),
      ...part.fixedLines,
    ]
      .filter((line) => line.trim() !== '')
      .join('\n'),
  )
  return [program.title, ...blocks].filter(Boolean).join('\n\n')
}
