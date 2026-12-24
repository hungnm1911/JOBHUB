import assert from 'node:assert/strict'
import { test } from 'node:test'

import { computeAnchoredPanelBox } from '../src/components/ui/useAnchoredPanel.js'

const anchor = { top: 400, bottom: 440, left: 80, right: 320 }

test('dropdown stays below the trigger when the viewport has room', () => {
  const box = computeAnchoredPanelBox({
    anchorRect: anchor,
    panelWidth: 240,
    viewportWidth: 1280,
    viewportHeight: 800,
  })

  assert.equal(box.placement, 'bottom')
  assert.equal(box.top, 446)
  assert.equal(box.left, 80)
  assert.equal(box.width, 240)
  assert.ok(box.maxHeight >= 120)
})

test('dropdown flips above the trigger near the bottom of the viewport', () => {
  const box = computeAnchoredPanelBox({
    anchorRect: { top: 740, bottom: 780, left: 40, right: 280 },
    panelWidth: 240,
    panelHeight: 280,
    viewportWidth: 1280,
    viewportHeight: 800,
  })

  assert.equal(box.placement, 'top')
  assert.equal(box.bottom, 66)
  assert.ok(box.maxHeight <= 740 - 6 - 8)
})

test('dropdown width and left edge stay inside a narrow viewport', () => {
  const box = computeAnchoredPanelBox({
    anchorRect: { top: 120, bottom: 160, left: 300, right: 380 },
    panelWidth: 384,
    align: 'end',
    viewportWidth: 360,
    viewportHeight: 640,
  })

  assert.equal(box.width, 344)
  assert.equal(box.left, 8)
  assert.ok(box.left + box.width <= 360 - 8)
})
