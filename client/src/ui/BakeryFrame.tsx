import type { ReactNode } from 'react';

/** Striped shop awning over a rounded window. */
export function BakeryFrame({ children }: { children: ReactNode }) {
  const flaps = 9;
  return (
    <div className="relative w-32 shrink-0 rounded-[26px] bg-cream p-2 pt-4 sm:pt-5 shadow-[0_14px_30px_-12px_rgb(40_20_20/0.6)] sm:w-60">
      <div className="relative aspect-[4/3] overflow-hidden rounded-[18px] bg-cocoa">{children}</div>
      <svg viewBox="0 0 180 34" className="absolute inset-x-[-6px] -top-2 w-[calc(100%+12px)] drop-shadow-[0_4px_3px_rgb(92_58_46/0.3)]" aria-hidden>
        {Array.from({ length: flaps }, (_, i) => (
          <path
            key={i} fill={i % 2 ? 'var(--cream)' : 'var(--strawberry)'}
            d={`M${i * 20} ${i === 0 ? 8 : 0}${i === 0 ? 'Q0 0 8 0' : ''}H${i === flaps - 1 ? 172 : (i + 1) * 20}${i === flaps - 1 ? 'Q180 0 180 8' : ''}V22a10 10 0 0 1-20 0Z`}
          />
        ))}
      </svg>
    </div>
  );
}
