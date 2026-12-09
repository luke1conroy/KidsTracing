import type { Point, Stroke } from './trace'

const p = (x: number, y: number): Point => ({ x, y })
function curve(a: Point, c: Point, d: Point, b: Point): Point[] {
  return Array.from({ length: 19 }, (_, i) => {
    const t = i / 18, u = 1 - t
    return p(
      u ** 3 * a.x + 3 * u ** 2 * t * c.x + 3 * u * t ** 2 * d.x + t ** 3 * b.x,
      u ** 3 * a.y + 3 * u ** 2 * t * c.y + 3 * u * t ** 2 * d.y + t ** 3 * b.y,
    )
  })
}

const top = p(35, 29), leftMiddle = p(9, 88), rightMiddle = p(61, 88)
const bottom = p(35, 148), middle = p(35, 86)
const connected = (...parts: Point[][]): Point[] => parts.flatMap((part, i) => part.slice(i ? 1 : 0))

// Simple print numerals. Each inner array specifies one continuous pen stroke.
const digits: Point[][][] = [
  [connected(
    curve(top, p(17, 29), p(9, 52), leftMiddle),
    curve(leftMiddle, p(9, 124), p(17, 148), bottom),
    curve(bottom, p(53, 148), p(61, 124), rightMiddle),
    curve(rightMiddle, p(61, 52), p(53, 29), top),
  )],
  [[p(19, 53), p(35, 29), p(35, 148)]],
  [connected(
    curve(p(10, 52), p(17, 19), p(56, 22), p(59, 52)),
    curve(p(59, 52), p(64, 82), p(26, 107), p(10, 148)),
    [p(10, 148), p(62, 148)],
  )],
  [connected(
    curve(p(11, 40), p(63, 1), p(79, 80), middle),
    curve(middle, p(79, 90), p(74, 173), p(10, 136)),
  )],
  [[p(45, 28), p(9, 102), p(63, 102)], [p(47, 28), p(47, 148)]],
  [
    [p(60, 29), p(16, 29), p(12, 86)],
    connected(curve(p(12, 86), p(31, 69), p(60, 80), p(61, 109)),
      curve(p(61, 109), p(61, 150), p(33, 161), p(11, 135))),
  ],
  [connected(
    curve(p(56, 32), p(22, 18), p(10, 66), p(11, 105)),
    curve(p(11, 105), p(10, 166), p(64, 161), p(62, 112)),
    curve(p(62, 112), p(62, 73), p(23, 71), p(12, 101)),
  )],
  [[p(8, 29), p(63, 29), p(24, 148)]],
  [connected(
    curve(top, p(6, 27), p(8, 68), middle),
    curve(middle, p(83, 112), p(67, 151), bottom),
    curve(bottom, p(3, 151), p(-13, 112), middle),
    curve(middle, p(62, 68), p(64, 27), top),
  )],
  [connected(
    curve(p(60, 70), p(60, 9), p(7, 18), p(9, 63)),
    curve(p(9, 63), p(9, 105), p(52, 97), p(58, 76)),
    curve(p(58, 76), p(65, 110), p(46, 147), p(19, 148)),
  )],
]

const plans = new Map<number, Stroke[]>()

export function numberStrokes(value: number): Stroke[] {
  if (!Number.isInteger(value) || value < 1 || value > 100) return []
  const cached = plans.get(value)
  if (cached) return cached
  const label = String(value)
  const cell = label.length === 3 ? 83 : 102
  // Preserve legibility on a phone: stretch a lone digit horizontally instead of using a tiny cell.
  const scaleX = label.length === 1 ? 1.45 : label.length === 2 ? 1.20 : 1
  const steps = Array.from(label).flatMap((digit, index) => {
    const center = 150 + (index - (label.length - 1) / 2) * cell
    return digits[Number(digit)].map((stroke): Stroke => {
      const samples = stroke.map(({ x, y }) => p(center + (x - 35) * scaleX, y))
      return { a: samples[0], b: samples[samples.length - 1], samples }
    })
  })
  plans.set(value, steps)
  return steps
}
