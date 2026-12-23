# Sill

**Try it now, no sign-up: https://sill-window.vercel.app**

![A living-room photo turned into a window, the view shifting from side to side](docs/window.gif)

Drop in any photo and it becomes a window. Move your head in front of the webcam (or the mouse, or tilt your
phone) and the view shifts as if you were looking through real glass. Record a 6 second clip to send.

Everything runs on your device: the photo and the camera picture are never uploaded. Only the models are
downloaded, once.

<img src="docs/phone.jpg" width="240" alt="Sill on a phone-sized screen, showing a cat asleep on a window ledge">

## Good to know
- The first visit downloads the depth model, so the first photo takes longer; it is kept after that.
- It suits photos with a clear subject and some room behind it. Dense scenes, such as a forest of thin trunks,
  break up when you lean.
- Clip recording needs a browser with video recording; the page says so if yours cannot.

## How it works
1. **Depth:** Depth Anything V2 Small (Apache-2.0) runs in a Web Worker through transformers.js, on WebGPU
   where available (about 0.3-0.5 s a photo on an M-series Mac) and WASM elsewhere.
2. **Gap fill:** pixels that stand out from the farthest pixel nearby are filled from the background around
   them (push-pull), giving a second, farther layer to show through when a near object moves aside.
3. **Window:** the photo becomes a 400x300 relief whose vertices sit on the rays they were photographed along,
   seen through an off-axis camera, so from straight ahead it is exactly the photo. Triangles that stretch over
   a depth jump fade out.
4. **Head:** MediaPipe Face Landmarker gives the irises; their spacing gives distance, their position gives the
   lean angle.
5. **Clip:** MediaRecorder captures a slow figure eight through the window (MP4 where the browser can, else WebM).

## Run
```bash
npm install
npm test
npm run dev
```
Then open http://localhost:5756.

## Licences
Code: MIT. Models: Apache-2.0 (Depth Anything V2 **Small** only; Base and Large are non-commercial and are
not used), MediaPipe Apache-2.0. Fonts: Fraunces and Figtree, SIL OFL. See `CREDITS.md`.
