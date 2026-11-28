import type { Song } from './types.ts'

const normalize = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/**
 * Busca por número o por palabras del título (sin importar tildes).
 * Los de la categoría preferida salen primero.
 */
export function searchSongs(
  songs: Song[],
  query: string,
  preferredCategory: string | null,
  limit = 30,
): Song[] {
  const q = normalize(query.trim())
  const preferred = (s: Song) =>
    preferredCategory !== null && s.categories.includes(preferredCategory)

  const matches = !q
    ? songs.filter(preferred)
    : /^\d+$/.test(q)
      ? songs.filter((s) => String(s.number) === q)
      : songs.filter((s) => {
          const title = normalize(s.title)
          return q.split(/\s+/).every((word) => title.includes(word))
        })

  return matches
    .sort(
      (a, b) =>
        Number(preferred(b)) - Number(preferred(a)) || a.title.localeCompare(b.title, 'es'),
    )
    .slice(0, limit)
}
