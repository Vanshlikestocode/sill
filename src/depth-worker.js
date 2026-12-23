// Runs Depth Anything V2 Small (Apache-2.0) on this device. Only model weights are fetched; the photo stays here.
import { pipeline, env, RawImage } from '@huggingface/transformers';
import { farFill, normalise } from './fill.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.wasmPaths = '/ort/';
const MODEL = 'onnx-community/depth-anything-v2-small';
let ready;

async function load(progress) {
  const gpu = 'gpu' in navigator && await navigator.gpu.requestAdapter().catch(() => null);
  const opts = { progress_callback: progress };
  if (gpu) {
    try { return { pipe: await pipeline('depth-estimation', MODEL, { ...opts, device: 'webgpu', dtype: 'fp16' }), device: 'webgpu' }; }
    catch (e) { console.warn('WebGPU depth failed, using WASM', e); }
  }
  return { pipe: await pipeline('depth-estimation', MODEL, { ...opts, device: 'wasm', dtype: 'q8' }), device: 'wasm' };
}

// The model session breaks for good if two runs overlap, so photos go one at a time and stale ones are skipped.
let queue = Promise.resolve(), newest = 0;
self.onmessage = ({ data }) => {
  if (data.type === 'depth') newest = data.id;
  queue = queue.then(() => handle(data));
};

async function handle(data) {
  try {
    ready ??= load(p => p.status === 'progress' && self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total }));
    const { pipe, device } = await ready;
    if (data.type === 'warm') return self.postMessage({ type: 'ready', device, id: data.id });
    if (data.id !== newest) throw new Error('superseded');
    const { bitmap } = data;
    const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
    c.drawImage(bitmap, 0, 0);
    const img = new RawImage(c.getImageData(0, 0, bitmap.width, bitmap.height).data, bitmap.width, bitmap.height, 4).rgb();
    const t = performance.now();
    const { predicted_depth } = await pipe(img);
    const ms = performance.now() - t;
    const [h, w] = predicted_depth.dims.slice(-2);
    const disp = normalise(predicted_depth.data);
    // Colour at depth resolution for the gap-filling background layer.
    const s = new OffscreenCanvas(w, h).getContext('2d');
    s.drawImage(bitmap, 0, 0, w, h);
    const rgba = new Uint8Array(s.getImageData(0, 0, w, h).data.buffer);
    const { bgDisp, bgRgba } = farFill(disp, rgba, w, h, Math.round(w / 20));
    self.postMessage({ type: 'depth', id: data.id, w, h, disp, bgDisp, bgRgba, ms, total: performance.now() - t, device },
      [disp.buffer, bgDisp.buffer, bgRgba.buffer]);
  } catch (e) {
    self.postMessage({ type: 'error', id: data.id, message: String(e?.message || e) });
  }
}
