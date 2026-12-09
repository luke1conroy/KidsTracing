import assert from 'node:assert/strict'
import { test } from 'node:test'
import { numberStrokes } from '../src/numbers.ts'
import { moveStroke, pointOn } from '../src/trace.ts'

test('all numbers 1–100 have valid, reachable tracing geometry', () => {
  for (let value = 1; value <= 100; value++) {
    const strokes = numberStrokes(value)
    assert.ok(strokes.length >= String(value).length, String(value))
    for (const [index, stroke] of strokes.entries()) {
      const info = `${value}, stroke ${index + 1}`
      assert.ok(stroke.samples.every(({x, y}) =>
        Number.isFinite(x) && Number.isFinite(y) && x >= 18 && x <= 282 && y >= 20 && y <= 160), info)
      let progress = 0
      for (let sample = 1; sample <= 180; sample++) {
        const next = moveStroke(stroke, progress, pointOn(stroke, sample / 180), 15)
        assert.ok(next >= progress, info)
        progress = next
      }
      assert.equal(progress, 1, info)
      assert.equal(moveStroke(stroke, 0, stroke.b, 15), 0, `End tap should not complete ${info}`)
    }
  }
})

test('10, 99 and 100 use distinct, left-to-right digit cells', () => {
  for (const value of [10, 99, 100]) {
    const strokes = numberStrokes(value)
    assert.equal(strokes.length, String(value).length)
    for (let i = 1; i < strokes.length; i++) {
      const left = Math.max(...strokes[i - 1].samples.map(p => p.x))
      const right = Math.min(...strokes[i].samples.map(p => p.x))
      assert.ok(right - left >= 12, `No crowding on ${value} at digit ${i + 1}: ${right - left}`)
    }
  }
})

test('out-of-range and non-integer values do not produce paths', () => {
  for (const value of [0, -1, 101, 2.5, NaN, Infinity]) assert.deepEqual(numberStrokes(value), [])
})
