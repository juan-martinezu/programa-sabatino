import { useState, type FormEvent } from 'react'
import { deleteSong, saveSong } from '../lib/api.ts'
import { formatSong } from '../lib/format.ts'
import { searchSongs } from '../lib/search.ts'
import { CATEGORIES, type Section, type Song } from '../lib/types.ts'
import ImportSongs from './ImportSongs.tsx'

interface Props {
  churchId: string
  songs: Song[]
  onChanged: () => void
}

const SECTIONS: Record<Section, string> = {
  himnario: 'Himnario',
  anexo: 'Anexo',
  ac: 'Anexo Congregacional',
  otros: 'Otros cantos',
}

const SHOWN = 50

export default function Songs({ churchId, songs, onChanged }: Props) {
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<Song>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const sections = Object.keys(SECTIONS)
  const results = query.trim()
    ? searchSongs(songs, query, null, SHOWN)
    : [...songs]
        .sort(
          (a, b) =>
            sections.indexOf(a.section) - sections.indexOf(b.section) ||
            (a.number ?? 0) - (b.number ?? 0),
        )
        .slice(0, SHOWN)

  function open(song: Song) {
    setError('')
    setEdit(song)
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      setEdit(undefined)
      onChanged()
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(() => saveSong(churchId, { ...edit!, title: edit!.title.trim() }))
  }

  function remove(song: Song) {
    if (confirm(`¿Borrar "${song.title}"?`)) void run(() => deleteSong(song.id))
  }

  if (edit) {
    const exists = songs.some((s) => s.id === edit.id)
    return (
      <form onSubmit={submit}>
        <button type="button" className="link" onClick={() => setEdit(undefined)}>
          ← Volver
        </button>
        <label>
          Título
          <input
            required
            pattern=".*\S.*"
            value={edit.title}
            onChange={(e) => setEdit({ ...edit, title: e.target.value })}
          />
        </label>
        <label>
          Sección
          <select
            value={edit.section}
            onChange={(e) => setEdit({ ...edit, section: e.target.value as Section })}
          >
            {Object.entries(SECTIONS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Número
          <input
            type="number"
            min={1}
            value={edit.number ?? ''}
            onChange={(e) =>
              setEdit({ ...edit, number: e.target.value ? Number(e.target.value) : null })
            }
          />
        </label>
        <fieldset>
          <legend>Categorías</legend>
          {CATEGORIES.map((c) => (
            <label key={c.key} className="check">
              <input
                type="checkbox"
                checked={edit.categories.includes(c.key)}
                onChange={(e) =>
                  setEdit({
                    ...edit,
                    categories: e.target.checked
                      ? [...edit.categories, c.key]
                      : edit.categories.filter((k) => k !== c.key),
                  })
                }
              />{' '}
              {c.label}
            </label>
          ))}
        </fieldset>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="primary" disabled={busy}>
            Guardar canto
          </button>
          {exists && (
            <button type="button" className="danger" disabled={busy} onClick={() => remove(edit)}>
              Borrar
            </button>
          )}
        </div>
      </form>
    )
  }

  return (
    <section>
      <h2>Cantos ({songs.length})</h2>
      <input
        aria-label="Buscar por título o número"
        placeholder="Título o número"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p>
        <button
          className="primary"
          onClick={() =>
            open({
              id: crypto.randomUUID(),
              section: 'himnario',
              number: null,
              title: '',
              categories: [],
            })
          }
        >
          Nuevo canto
        </button>
      </p>
      <ul className="list">
        {results.map((song) => (
          <li key={song.id}>
            <button onClick={() => open(song)}>{formatSong(song)}</button>
          </li>
        ))}
      </ul>
      {results.length === SHOWN && <p>Se muestran {SHOWN}. Busca para ver otros.</p>}
      {error && <p className="error">{error}</p>}
      <ImportSongs churchId={churchId} existing={songs} onImported={onChanged} />
    </section>
  )
}
