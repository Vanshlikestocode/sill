// Gaps behind near objects get a background layer. A pixel is "near" if it stands out from the farthest
// pixel within r (r is at least the largest parallax shift); near pixels are filled smoothly from the known
// background around them (push-pull), so the gap shows soft background, not a stretched copy of the object.
export function farFill(disp, rgba, w, h, r, t = 0.05) {
  const lo = minFilter(disp, w, h, r);
  const known = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) known[i] = disp[i] - lo[i] > t ? 0 : 1;
  const ch = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { ch[i * 4] = disp[i]; ch[i * 4 + 1] = rgba[i * 4]; ch[i * 4 + 2] = rgba[i * 4 + 1]; ch[i * 4 + 3] = rgba[i * 4 + 2]; }
  const f = pushPull(ch, known, w, h, 4);
  const bgDisp = new Float32Array(w * h), bgRgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    bgDisp[i] = Math.min(disp[i], f[i * 4]);   // the background layer never comes nearer than the photo
    bgRgba[i * 4] = f[i * 4 + 1]; bgRgba[i * 4 + 1] = f[i * 4 + 2]; bgRgba[i * 4 + 2] = f[i * 4 + 3]; bgRgba[i * 4 + 3] = 255;
  }
  return { bgDisp: boxBlur(bgDisp, w, h, 2), bgRgba, known };
}

function minFilter(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = Infinity;
    for (let k = Math.max(0, x - r), e = Math.min(w - 1, x + r); k <= e; k++) m = Math.min(m, a[y * w + k]);
    t[y * w + x] = m;
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    let m = Infinity;
    for (let k = Math.max(0, y - r), e = Math.min(h - 1, y + r); k <= e; k++) m = Math.min(m, t[k * w + x]);
    o[y * w + x] = m;
  }
  return o;
}

// Fill unknown pixels (weight 0) from a pyramid of weighted averages, finest information first.
function pushPull(val, wt, w, h, n) {
  if (w <= 1 && h <= 1) return val.slice();
  const W = Math.ceil(w / 2), H = Math.ceil(h / 2), cv = new Float32Array(W * H * n), cw = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = (y >> 1) * W + (x >> 1), q = wt[i];
    if (!q) continue;
    cw[j] += q;
    for (let c = 0; c < n; c++) cv[j * n + c] += val[i * n + c] * q;
  }
  for (let j = 0; j < W * H; j++) if (cw[j]) for (let c = 0; c < n; c++) cv[j * n + c] /= cw[j];
  for (let j = 0; j < W * H; j++) cw[j] = Math.min(1, cw[j]);
  const coarse = pushPull(cv, cw, W, H, n);
  const out = new Float32Array(w * h * n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = Math.min(1, wt[i]);
    // bilinear read of the coarse level so the fill has no blocks
    const fx = Math.min(W - 1, Math.max(0, (x - 0.5) / 2)), fy = Math.min(H - 1, Math.max(0, (y - 0.5) / 2));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    for (let c = 0; c < n; c++) {
      const g = (xx, yy) => coarse[(yy * W + xx) * n + c];
      const up = (g(x0, y0) * (1 - tx) + g(x1, y0) * tx) * (1 - ty) + (g(x0, y1) * (1 - tx) + g(x1, y1) * tx) * ty;
      out[i * n + c] = a * val[i * n + c] + (1 - a) * up;
    }
  }
  return out;
}

// Normalise raw model output to 0..1 (1 = near), clipping the 1% extremes so one hot pixel can't flatten the scene.
export function normalise(raw) {
  const s = Float32Array.from(raw).sort();
  const lo = s[Math.floor(s.length * 0.01)], hi = s[Math.floor(s.length * 0.99)];
  const out = new Float32Array(raw.length), span = hi - lo || 1;
  for (let i = 0; i < raw.length; i++) out[i] = Math.min(1, Math.max(0, (raw[i] - lo) / span));
  return out;
}

function boxBlur(a, w, h, r) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { s += a[y * w + k]; n++; }
    t[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { s += t[k * w + x]; n++; }
    o[y * w + x] = s / n;
  }
  return o;
}
