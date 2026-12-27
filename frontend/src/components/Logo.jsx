import { useId } from 'react';

/** The house-and-nest mark of the logo, drawn so it stays sharp at any size. */
export const Logo = ({ light = false }) => {
  const gradient = useId();
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg viewBox="0 0 64 60" className="h-9 w-auto" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#12c4cf" />
            <stop offset="1" stopColor="#0b8494" />
          </linearGradient>
        </defs>
        <g
          fill="none"
          stroke={`url(#${gradient})`}
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 27 L32 4 L61 27" />
          <path d="M10 29 V50 Q10 56 16 55.5 C28 54.500 41 45 41 33 A9.500 9.500 0 1 0 25 39 C29 43 31 45 33 49" />
          <path d="M54 29 V50 Q54 56 48 55.500 Q42 55 38 53" />
        </g>
      </svg>
      <span
        className={`font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}
      >
        Urban<span className={light ? 'text-[#5cd5de]' : 'text-brand'}>Nest</span>
      </span>
    </span>
  );
};
