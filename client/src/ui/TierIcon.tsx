import { useId } from 'react';
import { colors, dripColors, frostingColors, spongeColors, type Tier } from '@sweet/shared';

/** A little picture of one tier, matching how it will look in 3D. */
export function TierIcon({ flavor, frosting, frostingColor, drip }: Tier) {
  const clip = useId();
  const cream = frostingColors[frostingColor];
  const sponge = spongeColors[flavor];
  const shade = { stroke: colors.cocoa, strokeOpacity: 0.16, strokeWidth: 1.5, fill: 'none' } as const;
  return (
    <svg viewBox="0 0 72 52" className="h-12 w-full" aria-hidden>
      <defs><clipPath id={clip}><rect x="8" y="8" width="56" height="38" rx="8" /></clipPath></defs>
      <ellipse cx="36" cy="46" rx="30" ry="4" fill={colors.cocoa} opacity="0.1" />
      <g clipPath={`url(#${clip})`}>
        <rect x="8" y="8" width="56" height="38" fill={frosting === 'naked' ? colors.cream : cream} />
        {frosting === 'naked' && [8, 21, 34].map((y) => <rect key={y} x="8" y={y + 3} width="56" height="9.5" rx="2" fill={sponge} />)}
        {frosting === 'naked' && flavor === 'funfetti' && Array.from({ length: 18 }, (_, i) => (
          <circle key={i} cx={12 + ((i * 17) % 49)} cy={14 + (i % 3) * 13 + ((i * 5) % 4)} r="1.5"
            fill={[colors.strawberryDeep, colors.mintDeep, colors.lavenderDeep, colors.gold][i % 4]} />
        ))}
        {frosting === 'ruffles' && [16, 25, 34, 43].map((y) => (
          <path key={y} d={`M8 ${y}q3.5 5 7 0t7 0t7 0t7 0t7 0t7 0t7 0t7 0`} {...shade} strokeOpacity={0.28} strokeWidth={2} />
        ))}
        <rect x="8" y="8" width="56" height="5" fill="#fff" opacity="0.4" />
      </g>
      {frosting === 'rosettes' && Array.from({ length: 7 }, (_, i) => (
        <g key={i} transform={`translate(${12 + i * 8} 10)`}>
          <path d="M-5 3Q-5-2 0-7Q5-2 5 3z" {...shade} style={{ fill: cream }} />
          <path d="M-5 38Q-5 33 0 29Q5 33 5 38z" {...shade} style={{ fill: cream }} />
        </g>
      ))}
      {drip !== 'none' && (
        <path fill={dripColors[drip]}
          d="M8 18V15a8 8 0 0 1 8-8h40a8 8 0 0 1 8 8v9c0 4-6 4-6 0v-3c0-3-4-3-4 0v10c0 4-7 4-7 0v-9c0-3-4-3-4 0v4c0 4-7 4-7 0v-5c0-3-4-3-4 0v13c0 4-7 4-7 0V21c0-3-4-3-4 0v6c0 4-6 4-6 0z" />
      )}
    </svg>
  );
}
