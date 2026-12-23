// A 6 s clip through the window: the eye traces a slow figure eight while the scene renders at export size
// into a 2D canvas (so the corner mark can be drawn), which MediaRecorder captures. Nothing is uploaded.
const MIMES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
export const pickMime = () => (typeof MediaRecorder === 'undefined' ? null : MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || null);

export async function recordClip(view, glCanvas, { seconds = 6, long = 1080, onTick } = {}) {
  const mime = pickMime();
  if (!mime) throw new Error('This browser cannot record video. Try Chrome, Edge or Safari.');
  const o = view.state.open, ar = o.w / o.h;
  const W = 2 * Math.round((ar >= 1 ? long : long * ar) / 2), H = 2 * Math.round((ar >= 1 ? long / ar : long) / 2);
  const out = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = out.getContext('2d');
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: mime, videoBitsPerSecond: 10e6 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => { rec.onstop = r; });

  const keep = { pr: view.renderer.getPixelRatio(), eye: view.eye.clone() };
  view.state.exportRect = { ...o };
  view.renderer.setPixelRatio(1);
  view.size(W, H);
  const D = view.state.D, amp = Math.tan(12 * Math.PI / 180) * D;
  rec.start(250);
  const t0 = performance.now();
  await new Promise((resolve) => {
    const frame = () => {
      const t = Math.min(1, (performance.now() - t0) / (seconds * 1000));
      const a = t * Math.PI * 2;
      view.eye.set(o.x + Math.sin(a) * amp, o.y + Math.sin(a * 2) * amp * 0.3, D);
      view.render();
      ctx.drawImage(glCanvas, 0, 0, W, H);
      mark(ctx, W, H);
      onTick?.(t);
      t < 1 ? requestAnimationFrame(frame) : resolve();
    };
    frame();
  });
  rec.stop();
  await done;
  view.state.exportRect = null;
  view.renderer.setPixelRatio(keep.pr);   // the caller resizes back to the page
  view.eye.copy(keep.eye);
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.includes('mp4') ? 'mp4' : 'webm', W, H };
}

function mark(ctx, W, H) {
  const s = Math.round(H * 0.028);
  ctx.font = `600 ${s}px "Fraunces Variable", Georgia, serif`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(42,24,16,.55)'; ctx.fillText('sill', W - s * 0.9 + 1, H - s * 0.7 + 1);
  ctx.fillStyle = 'rgba(246,233,218,.9)'; ctx.fillText('sill', W - s * 0.9, H - s * 0.7);
}
