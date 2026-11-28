import { useState } from 'react'

interface Props {
  text: string
  saveDisabled?: boolean
  onSave: () => Promise<void>
}

export default function ProgramActions({ text, saveDisabled, onSave }: Props) {
  // el mensaje solo vale para el texto sobre el que se actuó
  const [status, setStatus] = useState({ text: '', message: '' })
  const [saving, setSaving] = useState(false)
  const report = (message: string) => setStatus({ text, message })

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      report('Copiado. Pégalo en WhatsApp.')
    } catch {
      report('No se pudo copiar. Usa "Ver texto" y cópialo a mano.')
    }
  }

  async function share() {
    // cerrar el menú de compartir también rechaza la promesa; se ignora
    await navigator.share({ text }).catch(() => {})
  }

  async function save() {
    setSaving(true)
    report('Guardando…')
    try {
      await onSave()
      report('Programa guardado.')
    } catch (e) {
      report(`No se pudo guardar: ${(e as Error).message}`)
    }
    setSaving(false)
  }

  return (
    <>
      <details>
        <summary>Ver texto</summary>
        <textarea readOnly rows={20} value={text} />
      </details>
      <div className="actions">
        {status.text === text && <p role="status">{status.message}</p>}
        <button className="primary" onClick={copy}>
          Copiar para WhatsApp
        </button>
        {'share' in navigator && <button onClick={share}>Compartir</button>}
        <button onClick={save} disabled={saveDisabled || saving}>
          Guardar
        </button>
      </div>
    </>
  )
}
