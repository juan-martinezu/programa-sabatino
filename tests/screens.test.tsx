// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../src/lib/api.ts'
import { DEFAULT_TEMPLATES } from '../src/lib/defaultTemplates.ts'
import { CATEGORIES, type Song } from '../src/lib/types.ts'
import Workspace from '../src/pages/Workspace.tsx'

vi.mock('../src/lib/api.ts')

const songs: Song[] = CATEGORIES.flatMap(({ key }, c) =>
  Array.from({ length: 8 }, (_, i) => ({
    id: `${key}-${i}`,
    section: 'himnario' as const,
    number: c * 10 + i + 1,
    title: `Canto ${key} ${i}`,
    categories: [key],
  })),
)
const templates = DEFAULT_TEMPLATES.map((t, i) => ({ ...t, id: `t${i}` }))

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

async function open(role: 'admin' | 'editor' = 'admin') {
  render(<Workspace church={{ id: 'c', name: 'C', role }} userId="u" />)
  await screen.findByRole('button', { name: 'Generar programa' })
}

describe('pantallas', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(api.loadSongs).mockResolvedValue(songs)
    vi.mocked(api.loadTemplates).mockResolvedValue(templates)
    vi.mocked(api.saveProgram).mockImplementation(async (_c, template) => `p-${template}`)
  })
  afterEach(cleanup)

  it('genera, copia y guarda sin duplicar', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    await open()
    click('Generar programa')
    fireEvent.change(screen.getAllByLabelText(/Responsable de/)[0], {
      target: { value: 'Obr. Ejemplo' },
    })

    click('Copiar para WhatsApp')
    await screen.findByText(/Copiado/)
    const text: string = writeText.mock.calls[0][0]
    expect(text).toContain('SERVICIO MATUTINO')
    expect(text).toContain('SERVICIO VESPERTINO')
    expect(text).toContain('Obr. Ejemplo\nMOMENTOS DE GRATITUD\nCanto gratitud')

    click('Guardar')
    await screen.findByText('Programa guardado.')
    click('Guardar')
    await waitFor(() => expect(api.saveProgram).toHaveBeenCalledTimes(4))
    expect(vi.mocked(api.saveProgram).mock.calls.map((c) => c[4])).toEqual([
      undefined,
      undefined,
      'p-t0',
      'p-t1',
    ])
  })

  it('cambia un canto con el buscador', async () => {
    await open()
    click('Generar programa')
    fireEvent.click(screen.getAllByRole('button', { name: 'Buscar canto' })[0])
    fireEvent.change(screen.getByPlaceholderText('Título o número'), {
      target: { value: 'boda 3' },
    })
    click(/Canto boda 3/)
    expect(screen.getByText(/^Canto boda 3 #/)).toBeTruthy()
  })

  it('un editor no ve las pestañas de administración', async () => {
    await open('editor')
    expect(screen.queryByRole('button', { name: 'Servicios' })).toBeNull()
    expect(api.ensureDefaults).not.toHaveBeenCalled()
  })

  it('reordena las partes de un servicio y lo guarda', async () => {
    await open()
    click('Servicios')
    click('Matutino')
    fireEvent.click(screen.getAllByRole('button', { name: '↓ Bajar' })[0])
    click('Guardar servicio')
    await screen.findByText('Guardado.')
    const saved = vi.mocked(api.saveTemplate).mock.calls[0][1]
    expect(saved.id).toBe('t0')
    expect(saved.parts.slice(0, 2).map((p) => p.heading)).toEqual([
      'MOMENTOS DE GRATITUD',
      'Oración de Ofrecimiento',
    ])
    expect(saved.parts[0]).not.toHaveProperty('key')
  })

  it('edita un canto', async () => {
    await open()
    click('Cantos')
    click('Canto alabanza_padre 0 # 1')
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: ' Nuevo ' } })
    click('Guardar canto')
    await waitFor(() => expect(api.saveSong).toHaveBeenCalled())
    expect(vi.mocked(api.saveSong).mock.calls[0][1]).toMatchObject({
      id: 'alabanza_padre-0',
      title: 'Nuevo',
    })
  })

  it('abre un programa del historial y muestra miembros', async () => {
    vi.mocked(api.loadPrograms).mockResolvedValue([
      { id: 'p', date: '2026-11-28', program: { title: 'GUARDADO', parts: [] } },
    ])
    vi.mocked(api.loadMembers).mockResolvedValue({
      members: [{ user_id: 'u', email: 'yo@ejemplo.test', role: 'admin' }],
      invitations: [{ email: 'otra@ejemplo.test', role: 'editor' }],
    })
    await open()
    click('Historial')
    fireEvent.click(await screen.findByRole('button', { name: /GUARDADO/ }))
    expect(screen.getByRole('heading', { name: 'GUARDADO' })).toBeTruthy()
    click('Miembros')
    expect(await screen.findByText('yo@ejemplo.test')).toBeTruthy()
    expect(screen.getByText(/otra@ejemplo.test/)).toBeTruthy()
  })
})
