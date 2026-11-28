import { useEffect, useState } from 'react'
import ProgramActions from '../components/ProgramActions.tsx'
import ProgramEditor from '../components/ProgramEditor.tsx'
import { deleteProgram, loadPrograms, saveProgram, type SavedProgram } from '../lib/api.ts'
import { formatDate } from '../lib/dates.ts'
import { formatWhatsApp } from '../lib/format.ts'
import type { Song } from '../lib/types.ts'

interface Props {
  churchId: string
  songs: Song[]
}

export default function History({ churchId, songs }: Props) {
  const [programs, setPrograms] = useState<SavedProgram[]>()
  const [open, setOpen] = useState<SavedProgram>()
  const [error, setError] = useState('')

  useEffect(() => {
    loadPrograms(churchId)
      .then(setPrograms)
      .catch((e: Error) => setError(e.message))
  }, [churchId])

  async function save(current: SavedProgram) {
    await saveProgram(churchId, null, current.date, current.program, current.id)
    setPrograms((all) => all?.map((p) => (p.id === current.id ? current : p)))
  }

  async function remove(current: SavedProgram) {
    if (!confirm('¿Borrar este programa?')) return
    try {
      await deleteProgram(current.id)
      setPrograms((all) => all?.filter((p) => p.id !== current.id))
      setOpen(undefined)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (open) {
    return (
      <section>
        <button className="link" onClick={() => setOpen(undefined)}>
          ← Volver
        </button>
        <p>{formatDate(open.date)}</p>
        <ProgramEditor
          program={open.program}
          songs={songs}
          onChange={(program) => setOpen({ ...open, program })}
        />
        <ProgramActions text={formatWhatsApp(open.program)} onSave={() => save(open)} />
        <button className="danger" onClick={() => remove(open)}>
          Borrar programa
        </button>
        {error && <p className="error">{error}</p>}
      </section>
    )
  }

  return (
    <section>
      <h2>Programas guardados</h2>
      {error && <p className="error">{error}</p>}
      {!programs && !error && <p>Cargando…</p>}
      {programs?.length === 0 && <p>Todavía no hay programas guardados.</p>}
      <ul className="list">
        {programs?.map((p) => (
          <li key={p.id}>
            <button onClick={() => setOpen(p)}>
              {formatDate(p.date)} — {p.program.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
