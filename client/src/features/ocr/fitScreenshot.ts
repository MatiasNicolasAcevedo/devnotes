// OCR.space Free y el servidor admiten hasta 1 MB por archivo (S-112).
export const MAX_UPLOAD_BYTES = 1_000_000
// Dentro de los límites del servidor (8.192 px y 20 MP) y del canvas de iOS (16,7 MP).
const MAX_SIDE = 8_192
const MAX_PIXELS = 16_000_000
const QUALITIES = [0.92, 0.85, 0.75]
const MAX_RESIZES = 8

export class ScreenshotPreparationError extends Error {
  override name = 'ScreenshotPreparationError'
}

function encode(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}

/** Conserva los bytes originales si ya entran. Si no, baja primero la calidad y después el tamaño. */
export async function fitScreenshot(file: File): Promise<File> {
  if (file.size <= MAX_UPLOAD_BYTES) return file
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new ScreenshotPreparationError()
  }
  const canvas = document.createElement('canvas')
  try {
    const { width, height } = bitmap
    let scale = Math.min(
      1,
      MAX_SIDE / Math.max(width, height),
      Math.sqrt(MAX_PIXELS / (width * height)),
    )
    for (let resize = 0; resize < MAX_RESIZES; resize += 1, scale *= 0.8) {
      canvas.width = Math.max(1, Math.floor(width * scale))
      canvas.height = Math.max(1, Math.floor(height * scale))
      const context = canvas.getContext('2d')
      if (!context) break
      // JPEG no tiene transparencia: sin fondo, esas zonas quedarían negras.
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of QUALITIES) {
        const blob = await encode(canvas, quality)
        if (blob?.type === 'image/jpeg' && blob.size <= MAX_UPLOAD_BYTES) {
          return new File([blob], 'captura.jpg', { type: 'image/jpeg' })
        }
      }
    }
    throw new ScreenshotPreparationError()
  } finally {
    bitmap.close()
    canvas.width = 0
    canvas.height = 0
  }
}
