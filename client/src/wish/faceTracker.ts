import type { FaceScores } from '@sweet/shared';

export type FaceRequest = { model: string } | { frame: ImageBitmap };
export type FaceReply = { ready: true } | { ready: false; why: string } | { face: FaceScores | null };

export interface FaceTracker {
  /** Expression scores for the current video frame, or null when no face is in view. */
  read: (video: HTMLVideoElement) => Promise<FaceScores | null>;
}

let loading: Promise<FaceTracker> | null = null;

function start(): Promise<FaceTracker> {
  return new Promise((resolve, reject) => {
    // The model takes longer than a frame, so it lives in a worker where it can't stall the flame.
    const worker = new Worker(new URL('./faceWorker.ts', import.meta.url), { type: 'module' });
    let answer: (face: FaceScores | null) => void = () => {};
    const send = (message: FaceRequest, transfer: Transferable[] = []) => worker.postMessage(message, transfer);
    worker.onerror = (e) => reject(new Error(e.message));
    worker.onmessage = ({ data }: MessageEvent<FaceReply>) => {
      if ('face' in data) answer(data.face);
      else if (data.ready) {
        resolve({
          read: async (video) => {
            const frame = await createImageBitmap(video, { resizeWidth: 320, resizeHeight: Math.round((320 * video.videoHeight) / video.videoWidth) });
            return new Promise((done) => {
              answer = done;
              send({ frame }, [frame]);
            });
          },
        });
      } else {
        worker.terminate();
        reject(new Error(data.why));
      }
    };
    send({ model: new URL(`${import.meta.env.BASE_URL}models/face_landmarker.task`, location.href).href });
  });
}

/** The face model, loaded from our own server the first time it's needed. Video never leaves this device. */
export function faceTracker(): Promise<FaceTracker> {
  loading ??= start().catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}
