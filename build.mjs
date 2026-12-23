import { build } from 'esbuild';
import { cp, rm, mkdir } from 'node:fs/promises';

await rm('public/build', { recursive: true, force: true });
const entries = ['src/main.js', 'src/depth-worker.js'];
await build({
  entryPoints: entries, outdir: 'public/build',
  bundle: true, splitting: true, format: 'esm', minify: true, target: ['safari17', 'chrome113'], logLevel: 'warning',
});
await mkdir('public/fonts', { recursive: true });
await cp('node_modules/@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2', 'public/fonts/fraunces.woff2');
await cp('node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'public/fonts/figtree.woff2');
// Runtimes load their wasm at run time: serve our own copies instead of a CDN.
await cp('node_modules/@mediapipe/tasks-vision/wasm', 'public/wasm', { recursive: true });
await mkdir('public/ort', { recursive: true });
for (const f of ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm'])
  await cp(`node_modules/@huggingface/transformers/dist/${f}`, `public/ort/${f}`);
