// Uso: npm run import -- "ruta/al/Clasificación de Cantos.xlsx"
// Genera data/songs.json (carpeta ignorada por git).
import { mkdir, writeFile } from 'node:fs/promises'
import { readSheet } from 'read-excel-file/node'
import { parseSongRows } from '../src/lib/importSongs.ts'
import { CATEGORIES } from '../src/lib/types.ts'

const path = process.argv[2]
if (!path) {
  console.error('Falta la ruta del archivo .xlsx')
  process.exit(1)
}

const songs = parseSongRows(await readSheet(path))
await mkdir('data', { recursive: true })
await writeFile('data/songs.json', JSON.stringify(songs, null, 2))

console.log(`${songs.length} cantos → data/songs.json`)
for (const section of ['himnario', 'anexo', 'ac', 'otros']) {
  console.log(`  ${section}: ${songs.filter((s) => s.section === section).length}`)
}
console.log('Por categoría:')
for (const { key, label } of CATEGORIES) {
  console.log(`  ${label}: ${songs.filter((s) => s.categories.includes(key)).length}`)
}

const seen = new Map<string, string>()
for (const s of songs) {
  if (s.number === null) continue
  const ref = `${s.section} #${s.number}`
  const other = seen.get(ref)
  if (other) console.warn(`Número repetido ${ref}: "${other}" y "${s.title}"`)
  seen.set(ref, s.title)
}
