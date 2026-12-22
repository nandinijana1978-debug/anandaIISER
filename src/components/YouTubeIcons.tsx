import { useId } from 'react';

interface IconProps {
  className?: string;
}

/** Authentic rounded-rect YouTube emblem */
export function YouTubeLogo({ className = 'w-6 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 28 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M27.4 3.1a3.5 3.5 0 0 0-2.46-2.48C22.77 0 14 0 14 0S5.23 0 3.06.62A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.46 2.48C5.23 20 14 20 14 20s8.77 0 10.94-.62a3.5 3.5 0 0 0 2.46-2.48C28 14.7 28 10 28 10s0-4.7-.6-6.9Z"
        fill="#FF0000"
      />
      <path d="M11.2 14.25 18.45 10 11.2 5.75v8.5Z" fill="#FFFFFF" />
    </svg>
  );
}

/** Monochrome YouTube emblem for quiet icon rows */
export function YouTubeMonoIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 28 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M27.4 3.1a3.5 3.5 0 0 0-2.46-2.48C22.77 0 14 0 14 0S5.23 0 3.06.62A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.46 2.48C5.23 20 14 20 14 20s8.77 0 10.94-.62a3.5 3.5 0 0 0 2.46-2.48C28 14.7 28 10 28 10s0-4.7-.6-6.9Z"
        fill="currentColor"
      />
      <path d="M11.2 14.25 18.45 10 11.2 5.75v8.5Z" fill="#09090B" />
    </svg>
  );
}

/** Crisp YouTube Shorts stylized mark */
export function YouTubeShortsMark({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L17.6 9.3c1.64-.83 2.3-2.85 1.46-4.5-.83-1.63-2.85-2.29-4.5-1.45L6.2 7.57c-1.63.84-2.29 2.86-1.45 4.5.39.75 1.05 1.32 1.85 1.62l1.2.48-1.03.52c-1.64.83-2.3 2.85-1.46 4.5.83 1.63 2.85 2.29 4.5 1.45l8.36-4.22c1.63-.84 2.29-2.86 1.45-4.5a3.38 3.38 0 0 0-1.85-1.6Z"
        fill="#FF0000"
      />
      <path d="M10 14.65v-5.3L14.8 12 10 14.65Z" fill="#FFFFFF" />
    </svg>
  );
}

/** Solid green circle with a genuinely transparent upward arrow punched through */
export function GreenUpArrowCircle({ className = 'w-7 h-7' }: IconProps) {
  const maskId = useId();
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <mask id={maskId}>
          <rect width="32" height="32" fill="#FFFFFF" />
          <path
            d="M16 23V9.5M16 9.5L10.5 15M16 9.5L21.5 15"
            stroke="#000000"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <circle cx="16" cy="16" r="15" fill="#10B981" mask={`url(#${maskId})`} />
    </svg>
  );
}
