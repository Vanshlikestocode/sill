# Sill: design

Built against `~/.claude/design-ops/DESIGN_RULEBOOK.md`, `portfolio-40/BUILD-STANDARD.md` 2a and
`portfolio-40/THEMES.md` (award-site survey of 2026-12-07: colour from a real material, one brave field,
one clashing spark, display letters with character).

## Gate 1: the 10 questions
1. **Product.** "Drop a photo in and it turns into a window I can look through by moving my head, then I
   send the clip."
2. **Users.** Phone-photo people making something for family or a story (phone, 1-3 minutes, weekly);
   gift makers (laptop, careful, a few times a year); frame-mode owners (an old tablet on a shelf, glanced at).
3. **Industry.** Consumer photo toys and keepsakes (Polaroid, photo frames, Instagram effects). People trust
   the photo itself to be the hero and the tool to disappear around it.
4. **Personality.** Warm, homely, a little magic. Must NOT feel like a cold "AI depth estimation" lab demo
   or a neon VR showcase.
5. **Colour.** From the world of an old house window: a limewashed terracotta wall (the brave field), the dark
   umber of a painted sash, the glass reflecting sky (the spark, meaning "live / looking through"). The
   photo supplies all other colour. Journey: wall at dusk (terracotta) → the window opens onto your photo →
   daylight glass at export.
   - `wall` #D9774A, `wall-deep` #C8643B (only behind large type), `sash` #2A1810, `sash-raised` #3B2419,
     `ink` #2A1810 on wall (5.41:1), `paper` #F6E9DA on sash (14.2:1), `muted` #C9B8A6 on sash (8.8:1),
     `glass` #9FE3F0 accent, used only on sash surfaces (11.9:1) or as text-on-glass with ink (11.9:1),
     `ember` #E9A27A (warnings, on sash 8.0:1), `fault` #FF8F7A (errors on sash).
   - Banned here: near-black + cream page, navy, purple gradients.
6. **Type.** Display: Fraunces (OFL, variable; SOFT and WONK axes give a hand-made, homely serif). Body/UI:
   Figtree (OFL), 16 px base, scale 1.25, weights 400/600. Tabular figures for live readouts (angle, ms).
7. **References.** A Georgian sash window (glazing bars, putty lines, the sill as a shelf for controls);
   Polaroid's instant reveal (the depth "develops" like a print); View-Master reels (a toy that makes photos
   3D, and a strip of frames as the export motif); doomscalise.com (pinned full-screen scenes, scroll as camera);
   Pinea (the real image as the full canvas, data pinned on it).
8. **Components.** Drop zone (the window glass itself), demo photo picker (View-Master-style reel of 4),
   camera toggle with states (off / asking / tracking / lost face / denied), mode readout (head / drag / tilt),
   depth strength slider, focus slider, depth preview toggle, export button with progress and result
   (preview + save + share), toasts (Sonner-style, built in plain JS), loading (depth "developing"), errors
   (not an image, too large, no WebGL, model failed), Pro notify link.
9. **Information.** One page. First screen: the live window with a demo photo, already moving with your mouse;
   one line, "Drop a photo. Lean in." and the camera button. Scroll story (pinned, scroll drives the camera):
   (a) the photo flat, (b) depth develops in grey, (c) the camera swings to the side to show the relief and how
   edges are cut and gaps filled, (d) back to front: "Now move your head", (e) the clip strip. Then the
   studio (full window + sill controls) and a short privacy/pricing footer.
10. **Signature.** The sash window: a real 3D window frame (glazing bars, sill) that your photo sits behind,
   so leaning really feels like looking out of a house. The sill is the control shelf.

## The buyer's one doubt, and the moment that removes it
Doubt: "Will my own photo actually look good, or only their hand-picked demo?" The moment: drop your own
photo straight onto the hero window (no navigation, no sign-up), watch it develop, and lean. The best scene is
that one. It ends in something kept (the clip) and one next step (Pro notify).

## Gate 2: tokens (source of truth: `src/style.css` :root)
- Spacing 4/8/12/16/24/32/48/64/96. Radii: 4 (inputs), 12 (sill panels), 999 (pills). One frame line 1 px `line` (#F6E9DA at 18%).
- Motion: 160 ms (press), 320 ms (panels), 900 ms (depth develop), easing cubic-bezier(.2,.7,.1,1).
  The scene follows the head with a critically damped spring; with reduced motion the scene stays still
  unless the user drags, and scroll stages cut instead of glide.

## Engineering notes
- Depth: transformers.js `onnx-community/depth-anything-v2-small`, WebGPU (fp16) with WASM fallback, run in a Worker.
- Render: three.js plane mesh (256x192 segments) displaced by depth in the vertex shader; edge cutting by
  discarding stretched triangles (depth gradient), gaps filled by a blurred, depth-dilated background layer
  drawn behind. Off-axis (asymmetric frustum) projection from head position, so it is a true window.
- Head: MediaPipe Face Landmarker (iris midpoint and face width give x, y, z). Fallback: pointer, touch drag,
  DeviceOrientation.
- Export: canvas.captureStream + MediaRecorder (MP4 where supported, else WebM), a 6 s figure-eight path.
