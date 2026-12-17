import loaderUrl from 'mediapipe-wasm/vision_wasm_internal.js?url';
import binaryUrl from 'mediapipe-wasm/vision_wasm_internal.wasm?url';
import { FaceLandmarker } from '@mediapipe/tasks-vision';
import type { FaceReply, FaceRequest } from './faceTracker';

const reply = (message: FaceReply) => self.postMessage(message);

/**
 * MediaPipe loads its script with importScripts, which module workers don't have. Our own copy is
 * run here instead, as an ordinary global script: it isn't written for a module's strict mode.
 */
async function loadFactory() {
  const text = await (await fetch(loaderUrl)).text();
  (0, eval)(text);
}

async function create(delegate: 'GPU' | 'CPU', model: string): Promise<FaceLandmarker> {
  await loadFactory();
  return FaceLandmarker.createFromOptions(
    { wasmLoaderPath: '', wasmBinaryPath: binaryUrl },
    { baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true },
  );
}

let landmarker: FaceLandmarker | null = null;
let stamp = 0;

self.onmessage = async ({ data }: MessageEvent<FaceRequest>) => {
  if ('model' in data) {
    try {
      landmarker = await create('GPU', data.model).catch(() => create('CPU', data.model));
      reply({ ready: true });
    } catch (e) {
      reply({ ready: false, why: String(e) });
    }
    return;
  }
  // The model insists on timestamps that always move forward.
  stamp = Math.max(stamp + 1, performance.now());
  let face = null;
  try {
    const shapes = landmarker?.detectForVideo(data.frame, stamp).faceBlendshapes[0];
    if (shapes) face = Object.fromEntries(shapes.categories.map((c) => [c.categoryName, c.score]));
  } finally {
    data.frame.close();
    reply({ face });
  }
};
