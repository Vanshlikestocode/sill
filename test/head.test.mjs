import { test } from 'node:test';
import assert from 'node:assert/strict';
import { poseFromIrises } from '../src/head.js';

const vw = 640, vh = 480, f = 320 / Math.tan(Math.PI / 6);
const eyesAt = (cx, cy, zcm) => { const half = 6.3 / 2 * f / zcm / vw; return [{ x: cx - half, y: cy }, { x: cx + half, y: cy }]; };

test('a centred face 60 cm away is straight ahead at 60 cm', () => {
  const p = poseFromIrises(...eyesAt(0.5, 0.5, 60), vw, vh);
  assert.ok(Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9);
  assert.ok(Math.abs(p.z - 60) < 1e-6);
});

test('a face on the left of the image is to the viewer\'s right, and higher in the image is up', () => {
  const p = poseFromIrises(...eyesAt(0.3, 0.4, 50), vw, vh);
  assert.ok(p.x > 0 && p.y > 0);
  // 15 degrees of lean at 50 cm is about 13.4 cm
  const q = poseFromIrises(...eyesAt(0.5 - Math.tan(Math.PI / 12) * f / vw, 0.5, 50), vw, vh);
  assert.ok(Math.abs(q.x - 50 * Math.tan(Math.PI / 12)) < 1e-6);
});
