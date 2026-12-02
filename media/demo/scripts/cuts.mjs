// Cortes de video de T-110 sobre el mismo pipeline: la demo narrada horizontal y el tráiler vertical para redes.
// Cada script elige el corte con «--cut demo|trailer» (por defecto demo) y toma de acá sus entradas y salidas.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const BUILD = path.join(ROOT, 'build')

const CUTS = {
  demo: {
    name: 'demo',
    script: 'script.json',
    guion: 'GUION.md',
    manifest: 'manifest.json',
    pacing: 'pacing.json',
    control: 'demo-pacing.json',
    grep: 'demo tour: every delivered feature',
    capture: 'capture',
    timeline: 'timeline.json',
    out: 'demo',
    width: 1920,
    height: 1080,
    maxLine: 42,
    music: '-13dB',
    // Subtítulos quemados opcionales (--burn), en la franja inferior.
    burnStyle: 'FontName=Segoe UI,FontSize=15,Outline=1.2,Shadow=0,BorderStyle=3,BackColour=&H80000000,MarginV=20',
  },
  trailer: {
    name: 'trailer',
    script: 'trailer.json',
    guion: 'STORYBOARD-REDES.md',
    manifest: 'manifest-trailer.json',
    pacing: 'pacing-trailer.json',
    control: 'trailer-pacing.json',
    grep: 'demo tour: compact vertical trailer',
    capture: 'capture-trailer',
    timeline: 'timeline-trailer.json',
    out: 'trailer-redes',
    width: 1080,
    height: 1920,
    maxLine: 26,
    music: '-10dB',
    // En redes el video arranca sin sonido: el máster lleva los subtítulos quemados, sobre la barra de herramientas.
    burnStyle: 'FontName=Segoe UI,FontSize=11,Bold=1,Outline=1.4,Shadow=0,BorderStyle=3,BackColour=&H99000000,MarginV=62',
    burnAlways: true,
  },
}

export function cut(argv = process.argv) {
  const at = argv.indexOf('--cut')
  const name = at >= 0 ? argv[at + 1] : 'demo'
  const config = CUTS[name]
  if (!config) {
    console.error(`Corte desconocido: ${name}. Usar --cut demo o --cut trailer.`)
    process.exit(2)
  }
  return { ...config, scriptData: JSON.parse(fs.readFileSync(path.join(ROOT, config.script), 'utf8')) }
}

// Línea de comandos para bash (capture.sh): «node scripts/cuts.mjs <corte> <campo>».
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = CUTS[process.argv[2]]
  if (!config || !(process.argv[3] in config)) process.exit(2)
  console.log(config[process.argv[3]])
}

// Clip de voz vigente de una escena: existe y su JSON trae exactamente el diálogo actual; si no, null.
export function clipFor(manifest, scene) {
  const file = manifest[scene.id]
  if (!file) return null
  const full = path.isAbsolute(file) ? file : path.join(ROOT, file)
  const meta = full.replace(/\.mp3$/, '.json')
  if (!fs.existsSync(full) || !fs.existsSync(meta)) return null
  return JSON.parse(fs.readFileSync(meta, 'utf8')).text === scene.dialogue ? full : null
}
