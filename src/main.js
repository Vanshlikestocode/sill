// Sill: page logic. One fixed scene; scroll moves through stages; the eye follows head, pointer or tilt.
import { createWindowView } from './window-view.js';
import { estimateDepth, warmDepth, onProgress } from './depth.js';
import { recordClip, pickMime } from './export.js';

const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('#scene');
const CM_PER_PX = 0.022;   // CSS pixel on a typical laptop screen; only used to find the window below the camera
const DEMOS = window.SILL_DEMOS || [];

let view;
try { view = createWindowView(canvas); } catch (e) {
  document.body.classList.add('no-webgl');
  $('#status').textContent = 'This browser has WebGL turned off, so the window cannot open. Try Chrome, Edge, Safari or Firefox with hardware acceleration.';
  throw e;
}

// ---------- layout: where the window opening sits for this screen ----------
let Z0 = 1;                  // resting eye distance in world units (canvas height = 1)
function openRect() {
  const A = view.state.A, pa = view.state.photoAspect || 4 / 3;
  if (A >= 1) {              // desktop: words on the left, window on the right
    const h = Math.min(0.66, (A * 0.5) / pa), w = h * pa;
    return { x: A / 2 - Math.max(w / 2 + A * 0.06, A * 0.3), y: 0.04, w, h };
  }
  const w = A * 0.86, h = Math.min(w / pa, 0.44);
  return { x: 0, y: 0.075, w: h * pa > w ? w : h * pa, h };
}
function resize() {
  view.size(innerWidth, innerHeight);
  view.state.open = openRect();
  // The eye rests where the window fills about 55 degrees, like the photo did; leaning is mapped by angle,
  // because a true-to-scale small window on a screen would show mostly its own frame.
  Z0 = Math.max(view.state.open.w, view.state.open.h) * 0.95;
  view.state.D = Z0;
  placeSill();
}
addEventListener('resize', resize);

// The sill bar and the drop glass are HTML laid over the 3D sill and opening.
function toCss(x, y) { return [(x / view.state.A + 0.5) * innerWidth, (0.5 - y) * innerHeight]; }
function placeSill() {
  const o = view.state.open;
  const [l, t] = toCss(o.x - o.w / 2, o.y + o.h / 2), [r, b] = toCss(o.x + o.w / 2, o.y - o.h / 2);
  Object.assign($('#glass').style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
  Object.assign($('#sill').style, { left: `${l - (r - l) * 0.07}px`, top: `${b + o.h * innerHeight * 0.05}px`, width: `${(r - l) * 1.14}px` });
}

// ---------- photo in, depth out ----------
const cache = new Map();
let current = null, strengthTarget = 0.15, develop = 1;
const status = (t) => { $('#status').textContent = t; };

function toCanvas(img) {
  const k = Math.min(1, 2048 / Math.max(img.width, img.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const flat = { w: 2, h: 2, disp: new Float32Array(4).fill(0.8), bgDisp: new Float32Array(4).fill(0.8), bgRgba: new Uint8Array(16) };

async function openPhoto(source, key) {
  const photo = toCanvas(source);
  current = key;
  view.setPhoto(photo, cache.get(key) || flat);
  view.state.photoAspect = photo.width / photo.height;
  resize();
  if (cache.has(key)) return status('');
  develop = 0;
  status('Reading depth on this device…');
  try {
    const d = await estimateDepth(photo);
    cache.set(key, d);
    if (current !== key) return;
    view.setPhoto(photo, d);
    develop = reduced ? 1 : 0.0001;
    $('#ms').textContent = `${(d.total / 1000).toFixed(1)} s`;
    status('');
  } catch (e) {
    if (e.message === 'superseded') return;
    status(`Depth failed: ${e.message}. The photo stays flat; try again or reload.`);
  }
}

async function openFile(file) {
  if (!file || !file.type.startsWith('image/')) return status('That is not a photo. Try a JPG, PNG, WebP or HEIC saved as JPG.');
  if (file.size > 40e6) return status('That photo is over 40 MB. Try a smaller copy.');
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    markReel(null);
    await openPhoto(bmp, `${file.name}:${file.size}:${file.lastModified}`);
  } catch { status('This photo could not be read here. Try saving it as JPG first.'); }
}

$('#file').addEventListener('change', (e) => openFile(e.target.files[0]));
$('#choose').addEventListener('click', () => $('#file').click());
addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('dragging'); openFile(e.dataTransfer.files[0]); });
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) openFile(f); });

// demo reel
function markReel(i) { document.querySelectorAll('#reel button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); }
$('#reel').innerHTML = DEMOS.map((d, i) => `<button type="button" aria-pressed="false" aria-label="Demo photo: ${d.label}" data-i="${i}"><img src="${d.thumb}" alt="" loading="lazy"></button>`).join('');
$('#reel').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const i = +b.dataset.i, img = new Image(); img.src = DEMOS[i].src; await img.decode();
  markReel(i); openPhoto(img, `demo:${i}`);
});

let modelBytes = {};
const loadStart = performance.now();
onProgress.add((p) => {
  modelBytes[p.file] = p;
  const all = Object.values(modelBytes), got = all.reduce((s, x) => s + (x.loaded || 0), 0), tot = all.reduce((s, x) => s + (x.total || 0), 0);
  // cached loads report progress too, so only speak up if it is slow (a real first download)
  if (tot > 1e6 && got < tot * 0.999 && performance.now() - loadStart > 1500) status(`Loading the depth model (downloaded once, then kept): ${(got / 1e6).toFixed(0)} of ${(tot / 1e6).toFixed(0)} MB`);
});

// ---------- where the eye is: head, pointer, tilt ----------
const user = { x: 0, y: 0, z: 1, src: 'pointer', last: 0 };
addEventListener('pointermove', (e) => {
  if (user.src === 'head') return;
  if (e.pointerType === 'touch' && !e.target.closest('#glass')) return;
  user.x = (e.clientX / innerWidth - 0.5) * 2; user.y = -(e.clientY / innerHeight - 0.5) * 2; user.z = 1; user.last = performance.now();
}, { passive: true });

let head = null;
const camBtn = $('#camera');
async function toggleCamera() {
  if (head) { head.stop(); head = null; user.src = 'pointer'; camState('off'); return; }
  camState('asking');
  try {
    const { startHead } = await import('./head.js');
    head = await startHead((p) => {
      if (!p) return camState('lost');
      camState('on');
      // angles from the window: the camera sits about half a page above it
      const up = innerHeight * CM_PER_PX * 0.5;
      user.hx = Math.tan(Math.atan2(p.x, p.z) * 1.4); user.hy = Math.tan(Math.atan2(p.y + up, p.z) * 1.4); user.hz = p.z / 60;
      user.src = 'head'; user.last = performance.now();
    });
    $('#selfie').srcObject = head.video.srcObject;
  } catch (e) {
    head = null; user.src = 'pointer';
    camState(e?.name === 'NotAllowedError' ? 'denied' : 'failed');
  }
}
function camState(s) {
  const t = { off: 'Use my camera', asking: 'Starting camera…', on: 'Camera on: lean', lost: 'Looking for your face…', denied: 'Camera blocked: drag instead', failed: 'Camera unavailable: drag instead' }[s];
  camBtn.textContent = t; camBtn.dataset.state = s; camBtn.setAttribute('aria-pressed', String(s === 'on' || s === 'lost'));
  $('#mode').textContent = s === 'on' || s === 'lost' ? 'head' : user.src === 'tilt' ? 'tilt' : matchMedia('(pointer: coarse)').matches ? 'drag' : 'mouse';
  document.body.classList.toggle('cam-on', s === 'on' || s === 'lost');
}
camBtn.addEventListener('click', toggleCamera);

// tilt (phones): iOS asks permission on a tap
if ('DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches) {
  $('#tilt').hidden = false;
  let base = null;
  $('#tilt').addEventListener('click', async () => {
    if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission().catch(() => 'denied') !== 'granted') return status('Tilt was not allowed. Drag the window instead.');
    user.src = 'tilt'; $('#mode').textContent = 'tilt'; $('#tilt').setAttribute('aria-pressed', 'true');
    addEventListener('deviceorientation', (e) => {
      if (user.src !== 'tilt' || e.gamma == null) return;
      base ??= e.beta;
      user.x = Math.max(-1, Math.min(1, e.gamma / 25)); user.y = Math.max(-1, Math.min(1, (base - e.beta) / 25)); user.z = 1; user.last = performance.now();
    });
  });
}

// ---------- scroll stages ----------
// Each stage: strength (x the photo's target), depth view, glazing bars, how much the user steers, and a scripted eye.
const STAGES = [
  { s: 1, show: 0, bars: 1, steer: 1, eye: [0, 0, 1] },        // hero: the live window
  { s: 0, show: 0, bars: 0, steer: 0.4, eye: [0, 0, 1] },      // a photo is stuck: flat
  { s: 1, show: 1, bars: 0, steer: 0.3, eye: [0.25, 0.1, 1] },   // depth, in clay tones
  { s: 1, show: 0, bars: 0, steer: 0, eye: [1.6, 0.35, 0.75] },  // seen from the side: cut free, gap filled
  { s: 1, show: 0, bars: 1, steer: 1, eye: [0, 0, 1] },        // now you
  { s: 1, show: 0, bars: 1, steer: 1, eye: [0, 0, 1] },        // keep it
];
const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function stageAt() {
  const s = Math.max(0, Math.min(STAGES.length - 1, scrollY / innerHeight));
  const i = Math.min(STAGES.length - 2, Math.floor(s)), t = ease(Math.min(1, s - i));
  const a = STAGES[i], b = STAGES[i + 1];
  document.body.dataset.stage = String(Math.round(s));
  return {
    s: lerp(a.s, b.s, t), show: lerp(a.show, b.show, t), bars: lerp(a.bars, b.bars, t), steer: lerp(a.steer, b.steer, t),
    eye: a.eye.map((v, k) => lerp(v, b.eye[k], t)),
  };
}

// ---------- tune + export ----------
$('#strength').addEventListener('input', (e) => { strengthTarget = +e.target.value; });
$('#focus').addEventListener('input', (e) => { view.state.focus = +e.target.value; });
$('#bars').addEventListener('change', (e) => { barsOn = e.target.checked; });
let barsOn = true, exporting = false;
if (!pickMime()) { $('#export').disabled = true; $('#export-note').textContent = 'This browser cannot record video. Chrome, Edge and Safari can.'; }
$('#export').addEventListener('click', async () => {
  if (exporting || !view.hasPhoto()) return;
  exporting = true; document.body.classList.add('recording');
  $('#export').disabled = true;
  try {
    const clip = await recordClip(view, canvas, { onTick: (t) => { $('#export').textContent = `Recording… ${Math.ceil(6 - t * 6)} s`; } });
    const url = URL.createObjectURL(clip.blob);
    const file = new File([clip.blob], `sill-window.${clip.ext}`, { type: clip.blob.type });
    $('#result').hidden = false;
    $('#clip').src = url;
    Object.assign($('#save'), { href: url, download: file.name });
    $('#share').hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    $('#share').onclick = () => navigator.share({ files: [file], title: 'A window into my photo' }).catch(() => {});
    $('#clip-meta').textContent = `${clip.W} × ${clip.H} ${clip.ext.toUpperCase()}, ${(clip.blob.size / 1e6).toFixed(1)} MB, made on this device`;
  } catch (e) {
    status(`Export failed: ${e.message}`);
  } finally {
    exporting = false; document.body.classList.remove('recording');
    $('#export').disabled = false; $('#export').textContent = 'Record a 6 s clip';
    resize();
  }
});

// ---------- frame loop ----------
const smooth = { x: 0, y: 0, z: 1 };
let tPrev = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  if (exporting) return;
  const dt = Math.min(0.05, (now - tPrev) / 1000); tPrev = now;
  const st = stageAt();
  if (develop < 1) develop = Math.min(1, develop + dt / 0.9);
  view.state.strength = strengthTarget * st.s * ease(develop);
  view.state.showDepth = Math.max(st.show, develop < 1 ? 0.6 * Math.sin(develop * Math.PI) : 0);
  view.state.bars = st.bars * (barsOn ? 1 : 0);

  // user's eye as an angle-ish offset; with no input for a while the window idles in a slow drift
  let ux, uy, uz;
  if (user.src === 'head' && user.hx != null) { ux = user.hx * Z0; uy = user.hy * Z0; uz = Math.min(1.6, Math.max(0.6, user.hz)); }
  else {
    const idle = !reduced && now - user.last > 2500 ? 1 : 0;
    const k = Math.tan(15 * Math.PI / 180) * Z0;
    ux = (user.x * (1 - idle) + idle * Math.sin(now / 2400) * 0.7) * k;
    uy = (user.y * (1 - idle) + idle * Math.sin(now / 3100) * 0.3) * k * 0.6;
    uz = 1;
  }
  const o = view.state.open;
  const tx = o.x + lerp(st.eye[0] * Z0 * 0.5, ux, st.steer), ty = o.y + lerp(st.eye[1] * Z0 * 0.5, uy, st.steer), tz = Z0 * lerp(st.eye[2], uz, st.steer);
  const a = 1 - Math.exp(-dt * (user.src === 'head' ? 14 : 8));   // critically damped feel without overshoot
  smooth.x += (tx - smooth.x) * a; smooth.y += (ty - smooth.y) * a; smooth.z += (tz - smooth.z) * a;
  view.eye.set(smooth.x, smooth.y, smooth.z);
  view.render();
  document.body.classList.toggle('empty', !view.hasPhoto());
  const deg = Math.atan2(smooth.x - o.x, smooth.z) * 180 / Math.PI;
  $('#angle').textContent = `${deg >= 0 ? '+' : '−'}${Math.abs(deg).toFixed(0).padStart(2, '0')}°`;
}

// ---------- start ----------
resize();
requestAnimationFrame(tick);
// the first photo goes up before the model starts, so the window is never empty while the model warms
if (DEMOS.length) { const img = new Image(); img.src = DEMOS[0].src; img.decode().then(() => { markReel(0); requestAnimationFrame(() => openPhoto(img, 'demo:0')); }); }
else warmDepth().catch(() => {});
window.__sill = { view, openFile, stageAt, lean: (x, y = 0) => Object.assign(user, { x, y, last: performance.now() + 1e9 }) };   // for the browser test only
