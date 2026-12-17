import { motionValue } from 'framer-motion';

/** Blow strength 0..1, shared by the meter and the flame without re-rendering either. */
export const breathLevel = motionValue(0);
