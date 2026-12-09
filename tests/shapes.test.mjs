import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shapes } from '../src/shapes.ts'
import { ink, moveStroke, pointOn } from '../src/trace.ts'

test('shape guides are distinct, finite and inside the phone viewbox', () => {
  const names = shapes.map(shape => shape.name)
  assert.deepEqual(names, ['Line', 'Arch', 'Circle', 'Square', 'Triangle', 'Rectangle', 'Oval', 'Diamond'])
  for (const { name, strokes } of shapes) {
    assert.equal(strokes.length, 1, name)
    const stroke = strokes[0]
    const points = stroke.samples ?? [stroke.a, stroke.b]
    assert.equal(points[0], stroke.a, name)
    assert.equal(points.at(-1), stroke.b, name)
    for (const [i, p] of points.entries()) {
      assert.ok(Number.isFinite(p.x) && p.x >= 25 && p.x <= 275, name)
      assert.ok(Number.isFinite(p.y) && p.y >= 22 && p.y <= 158, name)
      if (i) assert.notDeepEqual(p, points[i - 1], name)
    }
    assert.ok(!ink(stroke, 0.5).includes('NaN'), name)
  }
})

test('every shape requires forward travel and works with sparse touch positions', () => {
  for (const { name, strokes: [stroke] } of shapes) {
    assert.equal(moveStroke(stroke, 0, stroke.b, 30), 0, name)
    let progress = 0
    for (let i = 1; i <= 16; i++) {
      const next = moveStroke(stroke, progress, pointOn(stroke, i / 16), 30)
      assert.ok(next > progress, `${name} step ${i}`)
      progress = next
    }
    assert.equal(progress, 1, name)
  }
})

test('closed shapes have near-meeting endpoints and tolerate lift-and-resume', () => {
  for (const { name, strokes: [stroke] } of shapes.slice(2)) {
    const gap = Math.hypot(stroke.b.x - stroke.a.x, stroke.b.y - stroke.a.y)
    assert.ok(gap >= 8.9 && gap <= 9.2, name)
    let progress = 0
    for (let i = 1; i <= 8; i++) progress = moveStroke(stroke, progress, pointOn(stroke, i / 16), 30)
    assert.equal(moveStroke(stroke, progress, stroke.a, 30), progress, name)
    for (let i = 8; i <= 16; i++) progress = moveStroke(stroke, progress, pointOn(stroke, i / 16), 30)
    assert.equal(progress, 1, name)
  }
})
