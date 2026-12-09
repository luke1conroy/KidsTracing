import type { Point, Stroke } from './trace'

const point = (x: number, y: number): Point => ({ x, y })
const sampled = (samples: Point[]): Stroke => ({
  a: samples[0],
  b: samples[samples.length - 1],
  samples,
})

// Teaching guides are effectively closed under their round stroke caps. Give
// the trace engine separate start/end points so a sparse pointer stream can
// complete the final stroke without an ambiguous nearest-point tie.
const LOOP_GAP = 9
function loop(vertices: Point[]): Stroke {
  const start = vertices[0]
  const last = vertices[vertices.length - 1]
  const distance = Math.hypot(last.x - start.x, last.y - start.y)
  return sampled([...vertices, point(
    start.x + (last.x - start.x) * LOOP_GAP / distance,
    start.y + (last.y - start.y) * LOOP_GAP / distance,
  )])
}

function ellipse(rx: number, ry: number): Stroke {
  // Start at the top and move clockwise. The angle cutoff creates the gap.
  const extent = 2 * Math.PI - Math.asin(LOOP_GAP / rx)
  return sampled(Array.from({ length: 49 }, (_, i) => {
    const angle = -Math.PI / 2 + i * extent / 48
    return point(150 + rx * Math.cos(angle), 90 + ry * Math.sin(angle))
  }))
}

const arch = sampled(Array.from({ length: 33 }, (_, i) => {
  const angle = Math.PI + Math.PI * i / 32
  return point(150 + 91 * Math.cos(angle), 135 + 84 * Math.sin(angle))
}))

export const shapes: { name: string, strokes: Stroke[] }[] = [
  { name: 'Line', strokes: [sampled([point(46, 100), point(254, 100)])] },
  { name: 'Arch', strokes: [arch] },
  { name: 'Circle', strokes: [ellipse(61, 61)] },
  { name: 'Square', strokes: [loop([point(95, 35), point(205, 35), point(205, 145), point(95, 145)])] },
  { name: 'Triangle', strokes: [loop([point(150, 28), point(225, 146), point(75, 146)])] },
  { name: 'Rectangle', strokes: [loop([point(66, 42), point(234, 42), point(234, 138), point(66, 138)])] },
  { name: 'Oval', strokes: [ellipse(87, 52)] },
  { name: 'Diamond', strokes: [loop([point(150, 24), point(217, 90), point(150, 156), point(83, 90)])] },
]
