import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { extractionErrorMessage, extractScreenshot } from './api'
import { fitScreenshot, MAX_UPLOAD_BYTES } from './fitScreenshot'

// jsdom no decodifica ni codifica imágenes: acá se prueba la elección de calidad y tamaño.
// La codificación real se prueba en e2e/tests/ocr.spec.ts.
const encoded = vi.fn<(width: number, height: number, quality: number) => number | null>()
const close = vi.fn()
const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }
const big = () => new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], 'a.png', { type: 'image/png' })

function bitmap(width: number, height: number) {
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close }))
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    callback,
    type,
    quality = 1,
  ) {
    const size = encoded(this.width, this.height, quality)
    callback(size === null ? null : new Blob([new Uint8Array(size)], { type }))
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  encoded.mockReset()
  close.mockReset()
})

describe('fitScreenshot', () => {
  it('deja intacta una imagen que ya entra en el límite del proveedor', async () => {
    bitmap(100, 100)
    const file = new File([new Uint8Array(MAX_UPLOAD_BYTES)], 'a.png', { type: 'image/png' })
    expect(await fitScreenshot(file)).toBe(file)
    expect(createImageBitmap).not.toHaveBeenCalled()
  })

  it('baja la calidad antes que el tamaño', async () => {
    bitmap(2000, 1000)
    encoded.mockImplementation((_width, _height, quality) =>
      quality > 0.9 ? MAX_UPLOAD_BYTES + 1 : MAX_UPLOAD_BYTES,
    )
    const fitted = await fitScreenshot(big())
    expect(fitted).toMatchObject({ type: 'image/jpeg', size: MAX_UPLOAD_BYTES })
    expect(encoded.mock.calls).toEqual([
      [2000, 1000, 0.92],
      [2000, 1000, 0.85],
    ])
    expect(close).toHaveBeenCalledOnce()
  })

  it('reduce la imagen si la calidad no alcanza', async () => {
    bitmap(2000, 1000)
    encoded.mockImplementation((width) => (width > 1600 ? MAX_UPLOAD_BYTES + 1 : 10))
    await fitScreenshot(big())
    expect(encoded).toHaveBeenLastCalledWith(1600, 800, 0.92)
  })

  it.each([
    [16_384, 100],
    [10_000, 8_000],
  ])('respeta los límites de dimensiones con %i × %i', async (width, height) => {
    bitmap(width, height)
    encoded.mockReturnValue(10)
    await fitScreenshot(big())
    const [w, h] = encoded.mock.calls[0]
    expect(Math.max(w, h)).toBeLessThanOrEqual(8_192)
    expect(w * h).toBeLessThanOrEqual(16_000_000)
    expect(w / h).toBeCloseTo(width / height, 1)
  })

  it('explica una imagen que no se puede decodificar o codificar, sin enviarla', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    const { signal } = new AbortController()
    vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('fixture')))
    const undecodable: unknown = await extractScreenshot('work', big(), signal).catch(
      (error: unknown) => error,
    )
    expect(extractionErrorMessage(undecodable)).toMatch(/No se pudo preparar la imagen/)
    bitmap(100, 100)
    encoded.mockReturnValue(null)
    const failed: unknown = await extractScreenshot('work', big(), signal).catch(
      (error: unknown) => error,
    )
    expect(extractionErrorMessage(failed)).toMatch(/No se pudo preparar la imagen/)
    expect(close).toHaveBeenCalledOnce()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('no envía si se canceló mientras se preparaba', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
    bitmap(100, 100)
    encoded.mockReturnValue(10)
    const controller = new AbortController()
    const sending = extractScreenshot('work', big(), controller.signal)
    controller.abort()
    await expect(sending).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetch).not.toHaveBeenCalled()
  })
})
