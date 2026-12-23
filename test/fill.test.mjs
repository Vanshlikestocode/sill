import { test } from 'node:test';
import assert from 'node:assert/strict';
import { farFill, normalise } from '../src/fill.js';

test('a near square is replaced by the far background around it', () => {
  const w = 9, h = 9, disp = new Float32Array(w * h).fill(0.1), rgba = new Uint8Array(w * h * 4).fill(50);
  for (let y = 3; y < 6; y++) for (let x = 3; x < 6; x++) { disp[y * w + x] = 0.9; rgba.fill(255, (y * w + x) * 4, (y * w + x) * 4 + 4); }
  const { bgDisp, bgRgba } = farFill(disp, rgba, w, h, 2);
  const c = 4 * w + 4;
  assert.ok(Math.abs(bgDisp[c] - 0.1) < 1e-6);
  assert.equal(bgRgba[c * 4], 50);
});

test('normalise maps to 0..1 with near = 1', () => {
  const n = normalise(Float32Array.from({ length: 200 }, (_, i) => i));
  assert.equal(n[0], 0); assert.equal(n[199], 1); assert.ok(n[100] > 0.4 && n[100] < 0.6);
});
