// Main-thread handle on the depth worker. Replies carry the request id; only the newest request is wanted.
const worker = new Worker('/build/depth-worker.js', { type: 'module' });
const pending = new Map();
let nextId = 0;
export const onProgress = new Set();
worker.onmessage = ({ data }) => {
  if (data.type === 'progress') return onProgress.forEach((f) => f(data));
  const p = pending.get(data.id); pending.delete(data.id);
  if (!p) return;
  data.type === 'error' ? p.reject(new Error(data.message)) : p.resolve(data);
};
const ask = (msg, transfer) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  worker.postMessage({ ...msg, id }, transfer);
});
export const warmDepth = () => ask({ type: 'warm' });
let latest = 0;
// One fixed model input shape (the model's native 518 square) so WebGPU never recompiles between photos;
// the depth map is stretched back to the photo's shape by texture coordinates.
export async function estimateDepth(source, side = 518) {
  const mine = ++latest;
  const bitmap = await createImageBitmap(source, { resizeWidth: side, resizeHeight: side, resizeQuality: 'high' });
  const d = await ask({ type: 'depth', bitmap }, [bitmap]);
  if (mine !== latest) throw new Error('superseded');
  return d;
}
