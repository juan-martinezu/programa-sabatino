import { useState } from 'react'
import ProgramActions from '../components/ProgramActions.tsx'
import ProgramEditor from '../components/ProgramEditor.tsx'
import { saveProgram, type StoredTemplate } from '../lib/api.ts'
import { nextSaturday } from '../lib/dates.ts'
import { formatWhatsApp } from '../lib/format.ts'
import { generateProgram } from '../lib/generator.ts'
import type { Program, Song } from '../lib/types.ts'

interface Props {
  churchId: string
  songs: Song[]
  templates: StoredTemplate[]
}

interface Draft {
  templateId: string
  program: Program
  /** dónde quedó guardado, para actualizarlo en vez de duplicarlo */
  saved?: { id: string; date: string }
}

export default function Generate({ churchId, songs, templates }: Props) {
  const [date, setDate] = useState(() => nextSaturday())
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set())
  const [drafts, setDrafts] = useState<Draft[]>([])

  const selected = templates.filter((t) => !excluded.has(t.id))
  const text = drafts.map((d) => formatWhatsApp(d.program)).join('\n\n\n')

  function toggle(id: string) {
    const next = new Set(excluded)
    if (!next.delete(id)) next.add(id)
    setExcluded(next)
  }

  function generate() {
    if (drafts.length && !confirm('Se reemplazará el programa actual. ¿Continuar?')) return
    setDrafts(selected.map((t) => ({ templateId: t.id, program: generateProgram(t, songs) })))
  }

  const update = (templateId: string, change: Partial<Draft>) =>
    setDrafts((all) => all.map((d) => (d.templateId === templateId ? { ...d, ...change } : d)))

  async function save() {
    for (const draft of drafts) {
      const templateId = templates.some((t) => t.id === draft.templateId) ? draft.templateId : null
      const previous = draft.saved?.date === date ? draft.saved.id : undefined
      const id = await saveProgram(churchId, templateId, date, draft.program, previous)
      update(draft.templateId, { saved: { id, date } })
    }
  }

  return (
    <section>
      <label>
        Fecha
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <fieldset>
        <legend>Servicios</legend>
        {templates.map((t) => (
          <label key={t.id} className="check">
            <input type="checkbox" checked={!excluded.has(t.id)} onChange={() => toggle(t.id)} />{' '}
            {t.name}
          </label>
        ))}
      </fieldset>
      <button className="primary" onClick={generate} disabled={selected.length === 0}>
        Generar programa
      </button>

      {drafts.map((draft) => (
        <ProgramEditor
          key={draft.templateId}
          program={draft.program}
          songs={songs}
          onChange={(program) => update(draft.templateId, { program })}
        />
      ))}

      {drafts.length > 0 && <ProgramActions text={text} saveDisabled={!date} onSave={save} />}
    </section>
  )
}
