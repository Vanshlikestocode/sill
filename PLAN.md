# Sill: turn any photo into a window you can look through

Working name was "Window". Sill is short, ownable, and names the place you lean on to look out.

## The one job
Drop in a photo. A depth model on your own device turns it into a 3D scene. Move your head in front
of the webcam (or drag, or tilt your phone) and the photo shifts like a real window: near things slide
past far things. Export a short moving clip to send to someone.

Photos never leave the device. There is no account and no upload. The camera is opt-in.

## Who uses it, and how often
| User | Moment | Frequency |
|---|---|---|
| Someone with a phone full of photos (the main user) | "Make this one move" before sending it to family or posting a story | Weekly; bursts around trips, birthdays, holidays |
| Gift makers | Grandparents' wedding photo, a pet that died, a first home, turned into a moving clip or a frame | A few times a year, high intent |
| Old tablet or spare monitor owners | Frame mode: a desk window that looks back at you as you walk past | Always on once set up |
| Creators and small brands | A 6 s moving loop from a product or travel shot for Reels and Stories | Several per week |

Daily use is honest only for frame mode. The rest is weekly. The plan does not pretend otherwise.

## Why people would pay (the weakest point, addressed head-on)
Evidence that people already pay for or flock to this:
- LeiaPix (now Immersity AI) built a following on 3D-ised photos and now charges $4.99/mo for credits.
- Facebook 3D Photos (2018) and Apple's iOS Spatial Scenes (2025) were both mass-market features: the
  pull is real, but each is locked to one platform and does not export a clip you control.
- Digital photo frames are a steady gift category; a frame that "looks back" is a new reason to buy one.

What Sill sells is not the 3D effect (rivals give that away) but the output people keep:
1. **Free, forever, no sign-up:** unlimited photos, live head-tracked view, 6 s clip export at 1080 px
   with a small corner mark.
2. **Sill Pro, one-time $9** (no server cost, everything is on-device, so a lifetime price is safe):
   no mark, 4K export, 20 s clips, square, portrait and wallpaper sizes, and Frame mode (full-screen kiosk
   that follows whoever stands in front of it, for an old iPad or TV box).
3. **Gift packs, $4 each:** a clip plus a printable QR card that opens the clip, for birthdays and memorials.

Payment is phase 2 (Lemon Squeezy licence key checked offline). v1 ships fully free and unmarked except
the corner mark, and measures demand with an on-page "Notify me about Pro" link (mailto, no backend).
Kill signal: under 2% of clip exporters click it in the first month.

## Rivals
| Rival | What it does | Where Sill wins |
|---|---|---|
| Immersity AI | Cloud 3D-isation, credits, pre-baked camera paths | Private (no upload), free, live head tracking, instant |
| True3D WindowMode | Head-tracked window demo | Works on your photos, not GLB models |
| Apple iOS Spatial Scenes | Tilt-based depth on iPhone lock screen | Any device, webcam head tracking, exportable clip |
| CapCut / TikTok 3D photo effect | Template effect inside their app | Your own control of the camera, no watermark-to-app lock-in |

## Durability (5-6 years)
- Depth models only get better and smaller; swapping in a newer Apache-licensed model is a one-line change.
- Webcams, front cameras and WebGPU are now on almost every device; the browser is the stable platform.
- No server, so no running cost: the product survives with zero revenue and grows with any.
- Risk: platforms add this natively (Apple did). Mitigation: cross-device, exports, and frame mode.

## Licences
- Depth Anything V2 **Small** (Apache-2.0) via transformers.js ONNX. Base and Large are CC-BY-NC: never used.
- MediaPipe Face Landmarker (Apache-2.0), wasm and model self-hosted.
- three.js (MIT). Demo photos: own renders or public-domain/CC0 only, recorded in `CREDITS.md`.

## What "done" means
1. Drop a photo (or pick a demo), see the 3D window within 3 s on a recent laptop (WebGPU), under 10 s on WASM.
2. Head tracking with the camera on; drag, touch and phone tilt with it off. ±15° of head movement
   looks like a window: no hairline cracks, edges cut cleanly, gaps behind objects filled, not smeared.
3. Export a 6 s MP4 (or WebM where MP4 recording is missing) that plays in WhatsApp and Instagram.
4. Landing page to the bar in `BUILD-STANDARD.md` 2a: a live head-tracked hero, a scroll story where scroll
   is the camera, the visitor's own photo in the best scene.
5. Checked in a real browser at 375, 768, 1280 and 1440 px, with reduced motion, keyboard, no WebGL and
   camera-denied paths; no console errors. Then GitHub + Vercel.
