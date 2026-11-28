/** Fecha (AAAA-MM-DD, hora local) del próximo sábado; hoy si es sábado. */
export function nextSaturday(from: Date = new Date()): string {
  const date = new Date(from)
  date.setDate(date.getDate() + ((6 - date.getDay() + 7) % 7))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "2026-11-28" → "sáb, 28 nov 2026" */
export function formatDate(date: string): string {
  return new Date(`${date}T00:00`).toLocaleDateString('es', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
