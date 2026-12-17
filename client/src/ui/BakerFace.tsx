import { colors, playerColors, type PlayerColor } from '@sweet/shared';

/** A little macaron baker in a chef's hat. Without a color, an empty seat. */
export function BakerFace({ color, happy = false, small = false }: { color?: PlayerColor; happy?: boolean; small?: boolean }) {
  const skin = color ? playerColors[color] : '#eadbd2';
  const ink = color ? colors.cocoa : '#b9a598';
  return (
    <svg viewBox="0 0 64 70" className={small ? 'h-7' : 'h-20'} aria-hidden>
      <path d="M17 26c-9-1-11-14-1-16C18 1 30 0 33 6c6-6 17-2 16 6 9 3 6 15-2 14v7H17z" fill="#fff" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" opacity={color ? 1 : 0.7} />
      <path d="M8 46a24 20 0 0 1 48 0c0 3-2 4-4 4H12c-2 0-4-1-4-4z" fill={skin} />
      <path d="M10 51h44c0 10-8 17-22 17S10 61 10 51z" fill={skin} />
      <rect x="8" y="48.5" width="48" height="5" rx="2.5" fill={colors.cream} />
      <path d="M18 30h28v5H18z" fill="#fff" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" />
      {color && (
        <g stroke={ink} strokeWidth="2.6" strokeLinecap="round" fill="none">
          {happy ? <path d="M20 44q3-4 6 0M38 44q3-4 6 0" /> : <path d="M23 42v2M41 42v2" />}
          <path d={happy ? 'M28 57q4 5 8 0' : 'M29 57q3 2.5 6 0'} />
        </g>
      )}
      {color && <g fill="#fff" opacity="0.45"><circle cx="17" cy="47" r="2.6" /><circle cx="47" cy="47" r="2.6" /></g>}
    </svg>
  );
}
