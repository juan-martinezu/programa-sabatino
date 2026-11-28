import type { Program, Song, Template } from './types.ts'

/** Devuelve un número en [0, 1), como Math.random */
export type Random = () => number

/**
 * Un canto al azar de la categoría que no esté en `excludeIds`.
 * null si no queda ninguno.
 */
export function pickSong(
  songs: Song[],
  categoryKey: string,
  excludeIds: ReadonlySet<string>,
  random: Random = Math.random,
): Song | null {
  const options = songs.filter(
    (s) => s.categories.includes(categoryKey) && !excludeIds.has(s.id),
  )
  return options[Math.floor(random() * options.length)] ?? null
}

/** Ids de todos los cantos ya puestos en el programa. */
export function usedSongIds(program: Program): Set<string> {
  return new Set(program.parts.flatMap((p) => p.songs.flatMap((s) => (s ? [s.id] : []))))
}

/** Arma un programa según la plantilla, sin repetir cantos dentro de él. */
export function generateProgram(
  template: Template,
  songs: Song[],
  random: Random = Math.random,
): Program {
  const used = new Set<string>()
  return {
    title: template.title,
    parts: template.parts.map((part) => ({
      heading: part.heading,
      categoryKey: part.categoryKey,
      showLeader: part.showLeader,
      leader: '',
      fixedLines: [...part.fixedLines],
      songs: Array.from({ length: part.categoryKey ? part.songCount : 0 }, () => {
        const song = pickSong(songs, part.categoryKey!, used, random)
        if (song) used.add(song.id)
        return song
      }),
    })),
  }
}
