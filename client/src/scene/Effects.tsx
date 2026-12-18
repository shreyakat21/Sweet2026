import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import type { Quality } from '../lib/quality';

export function Effects({ quality }: { quality: Quality }) {
  // Start over when the list of effects changes. Dropping ambient occlusion from a running composer leaves its
  // depth buffers in two different formats, and from then on nothing new reaches the screen.
  const recipe = `${quality.ambientOcclusion}-${quality.bloom}-${quality.samples}`;
  return (
    <EffectComposer key={recipe} multisampling={quality.samples}>
      {quality.ambientOcclusion ? <N8AO halfRes aoRadius={0.45} distanceFalloff={0.6} intensity={1.6} color="#7a3b3b" /> : <></>}
      {quality.bloom ? <Bloom mipmapBlur intensity={0.4} luminanceThreshold={1.25} luminanceSmoothing={0.3} radius={0.7} /> : <></>}
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  );
}
