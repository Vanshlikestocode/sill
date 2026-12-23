// The scene: a limewashed wall at the screen plane (z = 0) with a window opening, its reveal, a sash and a
// sill. Behind it, the photo as a relief: each vertex is pushed back along the ray it was photographed on,
// so from straight ahead it is exactly the photo; from anywhere else an off-axis camera through the canvas
// rectangle gives true parallax. Triangles that stretch over a depth jump fade out, and a background layer
// (far depth, colour filled from the far side) shows through the gap. World units: canvas height = 1.
import * as THREE from 'three';

const reliefVert = /* glsl */`
uniform sampler2D uDepth; uniform vec2 uStep, uHalf, uCenter;
uniform float uD, uLn, uLf, uFocus, uPush, uMargin, uBack;
varying vec2 vUv;
float disp(vec2 uv) { return texture2D(uDepth, vec2(uv.x, 1.0 - uv.y)).r; }
float L(float d) { return 1.0 / (d * (1.0 / uLn - 1.0 / uLf) + 1.0 / uLf); }
void main() {
  // the mesh runs past the photo edge, mirrored, so leaning never looks past the photo
  vec2 u = (uv - 0.5) * (1.0 + 2.0 * uMargin) + 0.5;
  vec2 c = 1.0 - abs(1.0 - abs(u));
  vUv = c;
  float l = L(disp(c));
  float k = l / L(uFocus) * uPush;            // the focus depth sits exactly on the sash
  vec3 P = vec3(uCenter + (u - 0.5) * 2.0 * uHalf, 0.0);
  vec3 E0 = vec3(uCenter, uD);
  vec3 pos = E0 + (P - E0) * k;
  pos.z = min(pos.z - uBack, -0.002);   // nothing comes through the wall
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
}`;
const reliefFrag = /* glsl */`
uniform sampler2D uMap, uDepth; uniform vec2 uStep; uniform float uCut, uFlip, uShowDepth, uLn, uLf;
varying vec2 vUv;
float L(vec2 uv) { return 1.0 / (texture2D(uDepth, vec2(uv.x, 1.0 - uv.y)).r * (1.0 / uLn - 1.0 / uLf) + 1.0 / uLf); }
void main() {
  // stretched areas fade, measured per pixel so silhouettes follow the photo, not the mesh grid
  float lx = abs(L(vUv + vec2(uStep.x, 0.0)) - L(vUv - vec2(uStep.x, 0.0)));
  float ly = abs(L(vUv + vec2(0.0, uStep.y)) - L(vUv - vec2(0.0, uStep.y)));
  float a = 1.0 - smoothstep(uCut * 0.6, uCut * 1.6, max(lx, ly) / L(vUv));
  if (a < 0.02) discard;
  vec3 c = texture2D(uMap, vec2(vUv.x, mix(vUv.y, 1.0 - vUv.y, uFlip))).rgb;
  float d = texture2D(uDepth, vec2(vUv.x, 1.0 - vUv.y)).r;
  // depth shown as the wall's own clay tones: far = dark umber, near = pale lime
  vec3 dc = mix(vec3(0.17, 0.09, 0.06), vec3(0.98, 0.9, 0.82), d);
  gl_FragColor = vec4(mix(c, dc, uShowDepth), a);
  #include <colorspace_fragment>
}`;
// Limewash: flat clay colour with a soft brushed mottle in world space, so scaled quads never stretch it.
const wallVert = /* glsl */`varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const wallFrag = /* glsl */`
uniform vec3 uColor; varying vec3 vW;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vW.xy;
  float m = n(p * 6.0) * 0.5 + n(p * vec2(14.0, 40.0)) * 0.3 + n(p * 90.0) * 0.2;
  gl_FragColor = vec4(uColor * (0.965 + m * 0.07), 1.0);
  #include <colorspace_fragment>
}`;

export const COLORS = { wall: 0xd9774a, reveal: 0xe58c5f, sash: 0x2a1810, sill: 0xeeddc8 };

export function createWindowView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(COLORS.sash);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const eye = new THREE.Vector3(0, 0, 2);
  const state = {
    A: 1, D: 3, strength: 0.25, focus: 1, cut: 0.06, showDepth: 0, bars: 1,
    open: { x: 0, y: 0, w: 0.8, h: 0.6 }, // the window opening, world units
    exportRect: null,                     // when set, the camera looks only through this rectangle
  };

  scene.add(new THREE.HemisphereLight(0xfff3e6, 0x8a4a2a, 1.6));
  const sun = new THREE.DirectionalLight(0xffe6c8, 2.2); sun.position.set(-1.2, 1.6, 2.2); scene.add(sun);

  const box = new THREE.BoxGeometry(1, 1, 1), quad = new THREE.PlaneGeometry(1, 1);
  const wallMat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(COLORS.wall) } }, vertexShader: wallVert, fragmentShader: wallFrag });
  const walls = [0, 1, 2, 3].map(() => scene.add(new THREE.Mesh(quad, wallMat)).children.at(-1));
  const revealMat = new THREE.MeshLambertMaterial({ color: COLORS.reveal, emissive: 0x5a2a14 });   // limewash bounces light into the reveal
  const reveals = [0, 1, 2, 3].map(() => scene.add(new THREE.Mesh(quad, revealMat)).children.at(-1));
  const sashMat = new THREE.MeshStandardMaterial({ color: COLORS.sash, roughness: 0.55 });
  const sash = [0, 1, 2, 3, 4, 5].map(() => scene.add(new THREE.Mesh(box, sashMat)).children.at(-1));
  const sill = scene.add(new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: COLORS.sill, roughness: 0.8 }))).children.at(-1);
  const layers = [];

  function place(m, x, y, z, sx, sy, sz = 1) { m.position.set(x, y, z); m.scale.set(sx, sy, sz); }
  function layoutFrame() {
    const { x, y, w, h } = state.open, R = h * 0.09, W = 50, bar = h * 0.024, z = -R * 0.45;
    place(walls[0], x, y + h / 2 + W / 2, 0, W * 2, W); place(walls[1], x, y - h / 2 - W / 2, 0, W * 2, W);
    place(walls[2], x - w / 2 - W / 2, y, 0, W, h); place(walls[3], x + w / 2 + W / 2, y, 0, W, h);
    // reveal: the opening's inner faces, from the wall back to the sash
    place(reveals[0], x, y + h / 2, -R / 2, w, R); reveals[0].rotation.set(Math.PI / 2, 0, 0);
    place(reveals[1], x, y - h / 2, -R / 2, w, R); reveals[1].rotation.set(-Math.PI / 2, 0, 0);
    place(reveals[2], x - w / 2, y, -R / 2, R, h); reveals[2].rotation.set(0, Math.PI / 2, 0);
    place(reveals[3], x + w / 2, y, -R / 2, R, h); reveals[3].rotation.set(0, -Math.PI / 2, 0);
    place(sash[0], x, y + h / 2 - bar / 2, z, w, bar, bar); place(sash[1], x, y - h / 2 + bar, z, w, bar * 2, bar);
    place(sash[2], x - w / 2 + bar / 2, y, z, bar, h, bar); place(sash[3], x + w / 2 - bar / 2, y, z, bar, h, bar);
    place(sash[4], x, y, z + bar * 0.2, bar * 0.45 * state.bars, h, bar * 0.6); // glazing bars
    place(sash[5], x, y, z + bar * 0.2, w, bar * 0.45 * state.bars, bar * 0.6);
    sash[4].visible = sash[5].visible = state.bars > 0.01;
    place(sill, x, y - h / 2 - h * 0.018, h * 0.02, w * 1.14, h * 0.036, R + h * 0.06);
    sill.position.z = (h * 0.06 - R) / 2;
    for (const m of layers) {
      const u = m.material.uniforms, pa = state.photoAspect;
      // cover the opening, a little larger so the sash never shows a photo edge
      const hh = 0.5 * h * 1.02 * Math.max(1, (w / h) / pa), hw = hh * pa;
      u.uHalf.value.set(hw, hh); u.uCenter.value.set(x, y); u.uBack.value = R * 0.45;
      u.uD.value = state.D;   // the photo's rays start at the viewer's resting eye, so straight on it is exactly the photo
    }
  }

  function dataTex(arr, w, h, format, type) {
    const t = new THREE.DataTexture(arr, w, h, format, type);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }
  const toHalf = (f) => { const o = new Uint16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = THREE.DataUtils.toHalfFloat(f[i]); return o; };

  function layer(map, depthTex, flip, cut, push, order) {
    const u = {
      uMap: { value: map }, uDepth: { value: depthTex }, uStep: { value: new THREE.Vector2(1.5 / 400, 1.5 / 300) },
      uHalf: { value: new THREE.Vector2() }, uCenter: { value: new THREE.Vector2() },
      uD: { value: 1 }, uLn: { value: 1 }, uLf: { value: 2 }, uFocus: { value: 0.8 }, uPush: { value: push },
      uMargin: { value: 0.25 }, uBack: { value: 0 }, uCut: { value: cut }, uFlip: { value: flip }, uShowDepth: { value: 0 },
    };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 400, 300),
      new THREE.ShaderMaterial({ uniforms: u, vertexShader: reliefVert, fragmentShader: reliefFrag, transparent: order === 1 }));
    m.frustumCulled = false; m.renderOrder = order;
    scene.add(m); layers.push(m);
  }

  // photo: a canvas; depth: the worker's result
  function setPhoto(photo, depth) {
    layers.splice(0).forEach((m) => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); m.material.uniforms.uMap.value.dispose(); });
    const map = new THREE.CanvasTexture(photo); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const dTex = dataTex(toHalf(depth.disp), depth.w, depth.h, THREE.RedFormat, THREE.HalfFloatType);
    const bTex = dataTex(toHalf(depth.bgDisp), depth.w, depth.h, THREE.RedFormat, THREE.HalfFloatType);
    const bMap = dataTex(depth.bgRgba, depth.w, depth.h, THREE.RGBAFormat, THREE.UnsignedByteType); bMap.colorSpace = THREE.SRGBColorSpace;
    state.photoAspect = photo.width / photo.height;
    layer(bMap, bTex, 1, 1e9, 1.004, 0);   // data textures are stored top row first, hence the flip
    layer(map, dTex, 0, state.cut, 1, 1);
  }

  function size(w, h) {
    renderer.setSize(w, h, false);
    state.A = w / h;
  }

  function render() {
    layoutFrame();
    const r = state.exportRect || { x: 0, y: 0, w: state.A, h: 1 };
    const ex = eye.x, ey = eye.y, ez = Math.max(0.3, eye.z), n = 0.02, k = n / ez;
    camera.position.set(ex, ey, ez); camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective((r.x - r.w / 2 - ex) * k, (r.x + r.w / 2 - ex) * k, (r.y + r.h / 2 - ey) * k, (r.y - r.h / 2 - ey) * k, n, 200);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    for (const m of layers) {
      const u = m.material.uniforms, D = u.uD.value;
      u.uLn.value = D * 1.02; u.uLf.value = D * (1.02 + state.strength * 8);
      u.uFocus.value = state.focus; u.uShowDepth.value = state.showDepth;
      // nothing is stretched from the resting eye, so the photo stays whole there and opens up with the lean
      const lean = Math.hypot(ex - state.open.x, ey - state.open.y, ez - D) / D;
      if (m.renderOrder === 1) u.uCut.value = state.cut * Math.max(1, 0.2 / Math.max(lean, 1e-4));
    }
    renderer.render(scene, camera);
  }

  return { renderer, eye, state, setPhoto, size, render, hasPhoto: () => layers.length > 0 };
}
