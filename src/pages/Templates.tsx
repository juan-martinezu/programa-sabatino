import { useState, type FormEvent } from 'react'
import { deleteTemplate, saveTemplate, type StoredTemplate } from '../lib/api.ts'
import { cleanTemplate } from '../lib/editing.ts'
import { CATEGORIES, type TemplatePart } from '../lib/types.ts'

interface Props {
  churchId: string
  templates: StoredTemplate[]
  onChanged: () => void
}

type EditPart = TemplatePart & { key: string }
type Edit = Omit<StoredTemplate, 'parts'> & { parts: EditPart[]; isNew: boolean }

const withKey = (part: TemplatePart): EditPart => ({ ...part, key: crypto.randomUUID() })

const emptyPart = (): EditPart =>
  withKey({ heading: '', categoryKey: null, songCount: 0, showLeader: false, fixedLines: [] })

export default function Templates({ churchId, templates, onChanged }: Props) {
  const [edit, setEdit] = useState<Edit>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  function open(template?: StoredTemplate, copy = false) {
    setMessage('')
    const isNew = !template || copy
    setEdit({
      id: isNew ? crypto.randomUUID() : template.id,
      name: copy ? `${template!.name} (copia)` : (template?.name ?? ''),
      title: template?.title ?? '',
      parts: template?.parts.map(withKey) ?? [emptyPart()],
      isNew,
    })
  }

  const change = (values: Partial<Edit>) => {
    setMessage('')
    setEdit((e) => e && { ...e, ...values })
  }

  const changePart = (index: number, values: Partial<TemplatePart>) =>
    change({ parts: edit!.parts.map((p, i) => (i === index ? { ...p, ...values } : p)) })

  function move(index: number, step: -1 | 1) {
    const parts = [...edit!.parts]
    ;[parts[index], parts[index + step]] = [parts[index + step], parts[index]]
    change({ parts })
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      onChanged()
    } catch (e) {
      setMessage((e as Error).message)
    }
    setBusy(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const { isNew: _, ...template } = edit!
      await saveTemplate(churchId, cleanTemplate(template))
      change({ isNew: false })
      setMessage('Guardado.')
    })
  }

  function remove() {
    if (!confirm(`¿Borrar el servicio "${edit!.name}"?`)) return
    void run(async () => {
      await deleteTemplate(edit!.id)
      setEdit(undefined)
    })
  }

  if (!edit) {
    return (
      <section>
        <h2>Estructura de los servicios</h2>
        <ul className="list">
          {templates.map((t) => (
            <li key={t.id} className="row">
              <button className="grow" onClick={() => open(t)}>
                {t.name}
              </button>
              <button onClick={() => open(t, true)}>Duplicar</button>
            </li>
          ))}
        </ul>
        <button className="primary" onClick={() => open()}>
          Nuevo servicio
        </button>
      </section>
    )
  }

  return (
    <form onSubmit={submit}>
      <button type="button" className="link" onClick={() => setEdit(undefined)}>
        ← Volver (sin guardar se pierden los cambios)
      </button>
      <label>
        Nombre
        <input required value={edit.name} onChange={(e) => change({ name: e.target.value })} />
      </label>
      <label>
        Primera línea del programa
        <input
          required
          placeholder="SERVICIO MATUTINO"
          value={edit.title}
          onChange={(e) => change({ title: e.target.value })}
        />
      </label>

      {edit.parts.map((part, i) => (
        <fieldset key={part.key}>
          <legend>Parte {i + 1}</legend>
          <label>
            Encabezado
            <input
              value={part.heading}
              onChange={(e) => changePart(i, { heading: e.target.value })}
            />
          </label>
          <label>
            Cantos de la categoría
            <select
              value={part.categoryKey ?? ''}
              onChange={(e) =>
                changePart(i, {
                  categoryKey: e.target.value || null,
                  songCount: e.target.value ? part.songCount || 1 : 0,
                })
              }
            >
              <option value="">Sin cantos</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          {part.categoryKey && (
            <label>
              Cantidad de cantos
              <input
                type="number"
                required
                min={1}
                max={20}
                value={part.songCount || ''}
                onChange={(e) => changePart(i, { songCount: Number(e.target.value) })}
              />
            </label>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={part.showLeader}
              onChange={(e) => changePart(i, { showLeader: e.target.checked })}
            />{' '}
            Lleva responsable
          </label>
          <label>
            Líneas de texto (una por renglón)
            <textarea
              rows={Math.max(2, part.fixedLines.length)}
              value={part.fixedLines.join('\n')}
              onChange={(e) => changePart(i, { fixedLines: e.target.value.split('\n') })}
            />
          </label>
          <div className="row">
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)}>
              ↑ Subir
            </button>
            <button type="button" disabled={i === edit.parts.length - 1} onClick={() => move(i, 1)}>
              ↓ Bajar
            </button>
            <button
              type="button"
              className="danger"
              onClick={() => change({ parts: edit.parts.filter((_, j) => j !== i) })}
            >
              Quitar
            </button>
          </div>
        </fieldset>
      ))}
      <button type="button" onClick={() => change({ parts: [...edit.parts, emptyPart()] })}>
        + Agregar parte
      </button>

      <div className="actions">
        {message && <p role="status">{message}</p>}
        <button className="primary" disabled={busy}>
          Guardar servicio
        </button>
        {!edit.isNew && (
          <button
            type="button"
            className="danger"
            disabled={busy || templates.length <= 1}
            onClick={remove}
          >
            Borrar servicio
          </button>
        )}
      </div>
    </form>
  )
}
