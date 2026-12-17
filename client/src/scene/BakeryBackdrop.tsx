import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { captureBakery } from './bakeryRoom';

/** The softly blurred bakery surrounding the table. */
export function BakeryBackdrop() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const target = captureBakery(gl);
    scene.background = target.texture;
    return () => {
      scene.background = null;
      target.dispose();
    };
  }, [gl, scene]);
  return null;
}
