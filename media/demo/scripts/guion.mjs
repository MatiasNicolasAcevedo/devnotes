// Guion legible de cada corte (T-096, T-110) desde su JSON. Agrega el tiempo previsto de cada escena y, si existe
// la línea de tiempo del último montaje, el inicio y la duración real de la voz en el video final.
// Uso: node scripts/guion.mjs [--cut trailer]   → escribe GUION.md (demo) o STORYBOARD-REDES.md (tráiler)
import fs from 'node:fs'
import path from 'node:path'
import { cut, ROOT } from './cuts.mjs'

const selected = cut()
const script = selected.scriptData
const timelineFile = path.join(ROOT, 'build', selected.timeline)
const timeline = fs.existsSync(timelineFile) ? JSON.parse(fs.readFileSync(timelineFile, 'utf8')) : null
const final = Object.fromEntries((timeline?.scenes ?? []).map((s) => [s.id, s]))
const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const cell = (text) => String(text).replace(/\|/g, '\\|')
const command = `node scripts/guion.mjs${selected.name === 'demo' ? '' : ` --cut ${selected.name}`}`

const lines = [
  `# ${selected.name === 'demo' ? 'Guion' : 'Storyboard'} · ${script.title}`,
  '',
  `Generado con \`${command}\` desde [\`${selected.script}\`](${selected.script}), que es la fuente editable. `
    + `${script.app}. ${script.format ? `${script.format}. ` : ''}`
    + `Voz: ${script.voice.name} (${script.voice.provider}, \`${script.voice.id}\`, \`${script.voice.model}\`). `
    + `Cada escena arranca con ${script.lead} s de acción antes de la voz y termina con su pausa. `
    + 'El tiempo previsto estima 14,5 caracteres por segundo. Las columnas finales salen del último montaje.',
  '',
]
for (const chapter of script.chapters) {
  lines.push(`## ${chapter.id} · ${chapter.title}`, '', chapter.description + '.', '')
  lines.push('| ID | Ruta / estado inicial | Gesto | Diálogo | Resultado visible | Pausa | Previsto | Inicio final | Voz final |')
  lines.push('|---|---|---|---|---|---|---|---|---|')
  for (const scene of script.scenes.filter((s) => s.chapter === chapter.id)) {
    const expected = script.lead + scene.dialogue.length / 14.5 + scene.pause
    const done = final[scene.id]
    lines.push(`| ${scene.id} | ${cell(scene.route)} | ${cell(scene.gesture)} | ${cell(scene.dialogue)} | ${cell(scene.result)} | `
      + `${scene.pause} s | ${expected.toFixed(1)} s | ${done ? clock(done.voiceStart) : '—'} | `
      + `${done?.file ? done.voice.toFixed(1) + ' s' : '—'} |`)
  }
  lines.push('')
}
if (timeline) lines.push(`Duración final del video: ${clock(timeline.total)} (${timeline.total.toFixed(2)} s), ${timeline.cues} subtítulos.`, '')
fs.writeFileSync(path.join(ROOT, selected.guion), lines.join('\n'))
console.log(`ok ${path.join(ROOT, selected.guion)}`)
