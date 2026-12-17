import { blowConfig } from '@sweet/shared';

export interface MicMeter {
  /** Loudness of low, breathy rumble right now, 0..1. */
  read: () => number;
  stop: () => void;
}

export async function openMic(): Promise<MicMeter> {
  const stream = await navigator.mediaDevices.getUserMedia({
    // These filters exist to remove exactly the sound we're listening for.
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.4;
  context.createMediaStreamSource(stream).connect(analyser);
  void context.resume();
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const last = Math.max(2, Math.ceil(blowConfig.mic.maxHz / (context.sampleRate / analyser.fftSize)));
  return {
    read: () => {
      analyser.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 1; i <= last; i++) sum += bins[i]!;
      return sum / last / 255;
    },
    stop: () => {
      stream.getTracks().forEach((t) => t.stop());
      void context.close();
    },
  };
}
