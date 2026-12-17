import { Environment, Lightformer } from '@react-three/drei';

/** Warm key, soft fill, cool rim, plus softbox reflections rendered locally. */
export function Lighting({ shadowSize }: { shadowSize: number }) {
  return (
    <>
      <hemisphereLight args={['#fff6ea', '#ffc9c9', 0.55]} />
      <directionalLight
        position={[4.5, 7.5, 5]} intensity={2.1} color="#ffe3bd" castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.025} shadow-radius={5}
        shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-4}
        shadow-camera-near={1} shadow-camera-far={20}
      />
      <directionalLight position={[-6, 3.5, 3]} intensity={0.5} color="#ffe6e0" />
      <directionalLight position={[-3, 5, -7]} intensity={1.2} color="#dccfff" />
      <Environment resolution={256} frames={1} environmentIntensity={0.7}>
        <color attach="background" args={['#e8c9c0']} />
        <Lightformer form="rect" intensity={4} color="#fff1dc" position={[4, 5, 4]} scale={[5, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2} color="#ffe0ec" position={[-6, 2, 2]} scale={[4, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#e8e2ff" position={[0, 4, -7]} scale={[8, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={2.5} color="#ffffff" position={[0, 8, 0]} scale={4} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}
