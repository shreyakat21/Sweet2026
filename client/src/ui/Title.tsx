import { motion } from 'framer-motion';
import { colors } from '@sweet/shared';

const letters = [...'Sweet'];
const tints = [colors.strawberryDeep, colors.mintDeep, colors.lavenderDeep, '#e59a1c', colors.strawberryDeep];
const icing = [colors.strawberry, colors.mint, colors.lavender, colors.butter];

const drop = (i: number) => ({
  initial: { y: -90, opacity: 0, rotate: -12 },
  animate: { y: 0, opacity: 1, rotate: 0 },
  transition: { type: 'spring' as const, stiffness: 300, damping: 12, delay: 0.25 + i * 0.07 },
});

/** Scalloped biscuit with an iced digit. */
function Cookie({ digit, index }: { digit: string; index: number }) {
  const edge = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return <circle key={i} cx={50 + Math.cos(a) * 37} cy={50 + Math.sin(a) * 37} r="11" />;
  });
  return (
    <motion.svg
      viewBox="0 0 100 106" className="w-[1.02em] overflow-visible drop-shadow-[0_6px_5px_rgb(92_58_46/0.28)]"
      {...drop(index + 5)} whileHover={{ rotate: index % 2 ? 10 : -10, scale: 1.06 }}
    >
      <g fill="#c98442" transform="translate(0 4)">{edge}<circle cx="50" cy="50" r="40" /></g>
      <g fill="#eab672">{edge}<circle cx="50" cy="50" r="40" /></g>
      <circle cx="50" cy="50" r="36" fill={icing[index % icing.length]} />
      <path d="M22 42a30 30 0 0 1 22-20" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
      <text x="50" y="69" textAnchor="middle" fontSize="54" fontWeight="700" fill={colors.cream} stroke={colors.cocoa}
        strokeWidth="5" paintOrder="stroke" strokeLinejoin="round" fontFamily="'Fredoka Variable'">{digit}</text>
    </motion.svg>
  );
}

export function Title() {
  return (
    <h1 aria-label="Sweet 2026" className="font-display leading-[0.9] font-bold text-[clamp(3.9rem,min(19vw,15vh),5.6rem)] lg:text-[clamp(5rem,min(9.5vw,19vh),9rem)]">
      <span aria-hidden className="flex justify-center lg:justify-start">
        {letters.map((l, i) => (
          <motion.span
            key={i} {...drop(i)} className="inline-block"
            style={{ color: tints[i], WebkitTextStroke: `0.13em ${colors.cream}`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 0.05em 0 rgb(92 58 46 / 0.3))' }}
          >{l}</motion.span>
        ))}
      </span>
      <span aria-hidden className="mt-2 flex justify-center gap-[0.04em] text-[0.82em] lg:justify-start">
        {[...'2026'].map((d, i) => <Cookie key={i} digit={d} index={i} />)}
      </span>
    </h1>
  );
}
