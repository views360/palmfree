// Shrink a phone photo in the browser before upload. Drawing it onto a
// canvas and re-encoding also removes hidden data such as GPS location.

export type PreparedPhoto = {
  dataUrl: string
  /** base64 without the "data:image/jpeg;base64," prefix */
  base64: string
  width: number
  height: number
  bytes: number
  /** A rough sharpness score; low values suggest a blurry photo. */
  sharpness: number
}

const MAX_SIDE = 1600

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!file.type.startsWith('image/')) throw new Error('That file is not a photo. Choose a JPG, PNG or HEIC image.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This photo couldn't be opened. Try taking it again, or choose a JPG.")
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser could not process the photo.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const sharpness = estimateSharpness(ctx, width, height)
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  return { dataUrl, base64, width, height, bytes: Math.round((base64.length * 3) / 4), sharpness }
}

/** Mean absolute difference between neighbouring pixels in the centre of the photo. */
function estimateSharpness(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  const size = Math.min(400, w, h)
  const x0 = Math.floor((w - size) / 2)
  const y0 = Math.floor((h - size) / 2)
  const { data } = ctx.getImageData(x0, y0, size, size)
  let total = 0
  let n = 0
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size - 1; x += 2) {
      const i = (y * size + x) * 4
      const a = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11
      const b = data[i + 4] * 0.3 + data[i + 5] * 0.59 + data[i + 6] * 0.11
      total += Math.abs(a - b)
      n++
    }
  }
  return n ? total / n : 0
}
