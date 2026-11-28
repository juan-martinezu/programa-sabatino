import { useState } from 'react'
import { formatSong } from '../lib/format.ts'
import { searchSongs } from '../lib/search.ts'
import type { Song } from '../lib/types.ts'

interface Props {
  songs: Song[]
  category: string | null
  onPick: (song: Song) => void
}

export default function SongSearch({ songs, category, onPick }: Props) {
  const [query, setQuery] = useState('')
  const results = searchSongs(songs, query, category)

  return (
    <div className="search">
      <input
        autoFocus
        aria-label="Buscar por título o número"
        placeholder="Título o número"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul>
        {results.map((song) => (
          <li key={song.id}>
            <button onClick={() => onPick(song)}>{formatSong(song)}</button>
          </li>
        ))}
        {results.length === 0 && <li>Sin resultados</li>}
      </ul>
    </div>
  )
}
