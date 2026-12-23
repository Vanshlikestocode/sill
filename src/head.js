// Head position from the webcam, in centimetres from the camera (x right, y up, z out of the screen).
// Iris centres give position; the eye distance (about 6.3 cm) gives range. Frames are processed here only.

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const HFOV = 60 * Math.PI / 180; // typical laptop webcam; calibration is the user's lean, not this number

// Iris centres (normalised image coords) to a head position in cm. The image is mirrored for the viewer:
// moving your head to your right moves it left in the camera image, so x flips.
export function poseFromIrises(a, b, vw, vh) {
  const f = vw / 2 / Math.tan(HFOV / 2);
  const z = 6.3 * f / Math.hypot((a.x - b.x) * vw, (a.y - b.y) * vh);
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  return { x: -(mx - 0.5) * vw / f * z, y: -(my - 0.5) * vh / f * z, z };
}

export async function startHead(onPose) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: false });
  const video = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true });
  let lm;
  try {
    await video.play();
    const files = await FilesetResolver.forVisionTasks('/wasm');
    lm = await FaceLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL, delegate: 'GPU' }, runningMode: 'VIDEO', numFaces: 1,
    });
  } catch (e) { stream.getTracks().forEach(t => t.stop()); throw e; }   // never leave the camera on after a failed start
  let on = true, last = -1;
  const loop = () => {
    if (!on) return;
    if (video.currentTime !== last && video.readyState >= 2) {
      last = video.currentTime;
      const r = lm.detectForVideo(video, performance.now());
      const p = r.faceLandmarks?.[0];
      if (!p) onPose(null);
      else {
        onPose(poseFromIrises(p[468], p[473], video.videoWidth, video.videoHeight));
      }
    }
    video.requestVideoFrameCallback ? video.requestVideoFrameCallback(loop) : requestAnimationFrame(loop);
  };
  loop();
  return { video, stop() { on = false; stream.getTracks().forEach(t => t.stop()); lm.close(); } };
}
