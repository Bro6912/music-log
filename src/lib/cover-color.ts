const cache = new Map<string, Promise<CoverColor>>()

export interface CoverColor {
  hue: number
  tint: number
}

/** Finds the main colour of a cover from its image URL. */
export function getCoverColor(art: string): Promise<CoverColor> {
  let color = cache.get(art)
  if (!color) {
    color = readColor(art)
    cache.set(art, color)
  }
  return color
}

async function readColor(art: string): Promise<CoverColor> {
  const image = new Image()
  // Lets the canvas read covers that come from Spotify's image server.
  image.crossOrigin = 'anonymous'
  image.src = art
  await image.decode()

  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0, size, size)
  const { data } = context.getImageData(0, 0, size, size)

  // Group pixels by hue, counting vivid ones more, and pick the largest group.
  const groups = Array.from({ length: 18 }, () => ({ a: 0, b: 0, weight: 0 }))
  let total = 0
  for (let i = 0; i < data.length; i += 4) {
    const { a, b } = toOklab(data[i], data[i + 1], data[i + 2])
    const chroma = Math.hypot(a, b)
    total += chroma
    const group = groups[Math.floor(toHue(a, b) / 20) % 18]
    group.a += a * chroma
    group.b += b * chroma
    group.weight += chroma
  }

  // Black and white covers give a nearly grey page.
  const average = total / (size * size)
  const main = groups.reduce((best, group) => (group.weight > best.weight ? group : best))
  return { hue: toHue(main.a, main.b), tint: Math.min(0.13, average * 1.8) }
}

function toHue(a: number, b: number) {
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
}

function toOklab(red: number, green: number, blue: number) {
  const linear = (value: number) => {
    const v = value / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const r = linear(red), g = linear(green), b = linear(blue)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return {
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  }
}
