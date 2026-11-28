import { useState } from 'react'
import { formatSong } from '../lib/format.ts'
import { pickSong, usedSongIds } from '../lib/generator.ts'
import type { Program, ProgramPart, Song } from '../lib/types.ts'
import SongSearch from './SongSearch.tsx'

interface Props {
  program: Program
  songs: Song[]
  onChange: (program: Program) => void
}

export default function ProgramEditor({ program, songs, onChange }: Props) {
  /** "parte-canto" que tiene el buscador abierto */
  const [searching, setSearching] = useState('')

  function updatePart(index: number, change: Partial<ProgramPart>) {
    onChange({
      ...program,
      parts: program.parts.map((p, i) => (i === index ? { ...p, ...change } : p)),
    })
  }

  function setSong(partIndex: number, songIndex: number, song: Song) {
    updatePart(partIndex, {
      songs: program.parts[partIndex].songs.map((s, i) => (i === songIndex ? song : s)),
    })
    setSearching('')
  }

  function reroll(partIndex: number, songIndex: number) {
    const category = program.parts[partIndex].categoryKey
    const song = category && pickSong(songs, category, usedSongIds(program))
    if (song) setSong(partIndex, songIndex, song)
    else alert('No quedan más cantos en esta categoría. Usa el buscador.')
  }

  return (
    <article>
      <h2>{program.title}</h2>
      {program.parts.map((part, p) => (
        <div className="part" key={p}>
          {part.showLeader && (
            <input
              aria-label={`Responsable de ${part.heading}`}
              placeholder="Responsable (Obr. / Diác.)"
              value={part.leader}
              onChange={(e) => updatePart(p, { leader: e.target.value })}
            />
          )}
          <h3>{part.heading}</h3>
          {part.songs.map((song, s) => {
            const slot = `${p}-${s}`
            return (
              <div key={s}>
                <div className="song">
                  <span>{song ? formatSong(song) : <em>Sin canto disponible</em>}</span>
                  <button
                    title="Otro al azar"
                    aria-label="Otro al azar"
                    onClick={() => reroll(p, s)}
                  >
                    ↻
                  </button>
                  <button
                    title="Buscar canto"
                    aria-label="Buscar canto"
                    aria-expanded={searching === slot}
                    onClick={() => setSearching(searching === slot ? '' : slot)}
                  >
                    🔍
                  </button>
                </div>
                {searching === slot && (
                  <SongSearch
                    songs={songs}
                    category={part.categoryKey}
                    onPick={(chosen) => setSong(p, s, chosen)}
                  />
                )}
              </div>
            )
          })}
          {part.fixedLines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>
      ))}
    </article>
  )
}
