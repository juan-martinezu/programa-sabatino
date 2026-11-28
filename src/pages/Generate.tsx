import { useState } from 'react'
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
}

export default function Generate({ churchId, songs, templates }: Props) {
  const [date, setDate] = useState(() => nextSaturday())
  const [selected, setSelected] = useState(() => new Set(templates.map((t) => t.id)))
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const text = drafts.map((d) => formatWhatsApp(d.program)).join('\n\n\n')

  function toggle(id: string) {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    setSelected(next)
  }

  function generate() {
    if (drafts.length && !confirm('Se reemplazará el programa actual. ¿Continuar?')) return
    setDrafts(
      templates
        .filter((t) => selected.has(t.id))
        .map((t) => ({ templateId: t.id, program: generateProgram(t, songs) })),
    )
    setMessage('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setMessage('Copiado. Pégalo en WhatsApp.')
    } catch {
      setMessage('No se pudo copiar. Usa "Ver texto" y cópialo a mano.')
    }
  }

  async function share() {
    // cerrar el menú de compartir también rechaza la promesa; se ignora
    await navigator.share({ text }).catch(() => {})
  }

  async function save() {
    setSaving(true)
    setMessage('Guardando…')
    try {
      for (const d of drafts) await saveProgram(churchId, d.templateId, date, d.program)
      setMessage('Programa guardado.')
    } catch (e) {
      setMessage(`No se pudo guardar: ${(e as Error).message}`)
    }
    setSaving(false)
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
            <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />{' '}
            {t.name}
          </label>
        ))}
      </fieldset>
      <button className="primary" onClick={generate} disabled={selected.size === 0}>
        Generar programa
      </button>

      {drafts.map((draft) => (
        <ProgramEditor
          key={draft.templateId}
          program={draft.program}
          songs={songs}
          onChange={(program) => {
            setDrafts((all) =>
              all.map((d) => (d.templateId === draft.templateId ? { ...d, program } : d)),
            )
            setMessage('')
          }}
        />
      ))}

      {drafts.length > 0 && (
        <>
          <details>
            <summary>Ver texto</summary>
            <textarea readOnly rows={20} value={text} />
          </details>
          <div className="actions">
            {message && <p role="status">{message}</p>}
            <button className="primary" onClick={copy}>
              Copiar para WhatsApp
            </button>
            {'share' in navigator && <button onClick={share}>Compartir</button>}
            <button onClick={save} disabled={!date || saving}>
              Guardar
            </button>
          </div>
        </>
      )}
    </section>
  )
}
