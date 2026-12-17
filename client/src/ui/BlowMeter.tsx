import { useEffect, useRef } from 'react';
import { motion, useTransform } from 'framer-motion';
import { breathLevel } from '../wish/breath';

/** Fills up like icing being piped into a tube. */
export function BlowMeter() {
  const scaleX = useTransform(breathLevel, (v) => Math.min(1, Math.max(0, v)));
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => breathLevel.on('change', (v) => {
    bar.current?.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  }), []);
  return (
    <div
      ref={bar} role="meter" aria-label="Blow strength" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}
      className="h-6 w-full overflow-hidden rounded-full border-[3px] border-cream bg-cocoa/15 shadow-[inset_0_2px_4px_rgb(92_58_46/0.25)]"
    >
      <motion.div
        className="h-full w-full origin-left rounded-r-full bg-[linear-gradient(90deg,var(--mint),var(--butter)_55%,var(--strawberry))]"
        style={{ scaleX }}
      />
    </div>
  );
}
