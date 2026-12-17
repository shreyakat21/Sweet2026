import { colors, type Plate } from '@sweet/shared';

export function PlateIcon({ type }: { type: Plate }) {
  return (
    <svg viewBox="0 0 80 48" className="h-12" aria-hidden>
      {type === 'plate' && <><ellipse cx="40" cy="28" rx="34" ry="13" fill="#fff" stroke="#ecd9c6" strokeWidth="2.5" /><ellipse cx="40" cy="27" rx="22" ry="7.5" fill="none" stroke={colors.strawberry} strokeWidth="2.5" /></>}
      {type === 'stand' && <><path d="M36 18h8l2 18 10 6H24l10-6z" fill="#85d2b3" /><ellipse cx="40" cy="16" rx="32" ry="8" fill="#aee7cf" /><ellipse cx="40" cy="14.5" rx="26" ry="5" fill="#cdf3e2" /></>}
      {type === 'board' && <><rect x="52" y="22" width="26" height="9" rx="4.5" fill="#c98c55" /><ellipse cx="36" cy="28" rx="30" ry="13" fill="#c98c55" /><ellipse cx="36" cy="25" rx="30" ry="13" fill="#e6b07a" /><path d="M14 25q22-8 44 0M18 30q18-6 36 0" fill="none" stroke="#c98c55" strokeWidth="1.8" /></>}
      {type === 'doily' && <><ellipse cx="40" cy="26" rx="32" ry="14" fill="#fff" stroke="#f3b9ca" strokeWidth="5" strokeDasharray="0.1 7" strokeLinecap="round" /><ellipse cx="40" cy="26" rx="30" ry="12.5" fill="#fff" /><ellipse cx="40" cy="26" rx="22" ry="8.5" fill="none" stroke="#f3b9ca" strokeWidth="3.5" strokeDasharray="0.1 6" strokeLinecap="round" /></>}
    </svg>
  );
}
