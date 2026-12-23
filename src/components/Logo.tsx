import { useId } from 'react';

export interface LogoProps {
  /** Pixel width & height (square). Defaults to 40. */
  size?: number | string;
  /** Additional Tailwind / CSS classes applied to the outer wrapper. */
  className?: string;
  /** Accessible label. Leave empty when adjacent text already names the brand. */
  title?: string;
  /** Toggle soft ambient cobalt outer glow. Defaults to false. */
  glow?: boolean;
}

/**
 * Exact vector replication of the IATX "IX™" rounded-square logo:
 * - Pure squircle with no white border or grid lines
 * - Deep black diagonal core with vivid electric cobalt blue glows at top-right & bottom-left
 * - Sharp flat-edged wide geometric "IX" mark with subtle white-to-ice gradient + "TM"
 *
 * Importable as:
 *   import Logo from './Logo';
 *   import { IatxLogo } from './Logo';
 */
export function IatxLogo({
  size = 40,
  className = '',
  title = 'IATX Edge logo',
  glow = false,
}: LogoProps) {
  const uid = useId().replace(/:/g, '');
  const clipId = `iatx-clip-${uid}`;
  const trGlowId = `iatx-tr-${uid}`;
  const trEdgeId = `iatx-tre-${uid}`;
  const blGlowId = `iatx-bl-${uid}`;
  const blEdgeId = `iatx-ble-${uid}`;
  const textGradId = `iatx-text-${uid}`;

  // Continuous heavily-rounded square (squircle), borderless
  const squirclePath =
    'M60 4 C95 4 116 14 116 60 C116 106 95 116 60 116 C25 116 4 106 4 60 C4 14 25 4 60 4 Z';

  const dim = typeof size === 'number' ? `${size}px` : size;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${
        glow ? 'drop-shadow-[0_8px_22px_rgba(0,48,255,0.4)]' : ''
      } ${className}`}
      style={{ width: dim, height: dim }}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <svg
        viewBox="0 0 120 120"
        className="w-full h-full block"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={squirclePath} />
          </clipPath>

          {/* Top-right electric cobalt blue radial bloom */}
          <radialGradient id={trGlowId} cx="84%" cy="10%" r="60%" fx="88%" fy="8%">
            <stop offset="0%" stopColor="#0f4bff" stopOpacity="1" />
            <stop offset="28%" stopColor="#002cff" stopOpacity="0.96" />
            <stop offset="56%" stopColor="#00169a" stopOpacity="0.58" />
            <stop offset="82%" stopColor="#000638" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          {/* Secondary soft top-right blue-edge wrap */}
          <radialGradient id={trEdgeId} cx="96%" cy="30%" r="44%">
            <stop offset="0%" stopColor="#0c48ff" stopOpacity="0.82" />
            <stop offset="48%" stopColor="#001ca8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          {/* Bottom-left electric cobalt blue radial bloom */}
          <radialGradient id={blGlowId} cx="14%" cy="88%" r="62%" fx="10%" fy="92%">
            <stop offset="0%" stopColor="#2d6fff" stopOpacity="1" />
            <stop offset="22%" stopColor="#0036ff" stopOpacity="0.98" />
            <stop offset="52%" stopColor="#001aa8" stopOpacity="0.62" />
            <stop offset="80%" stopColor="#00063a" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          {/* Secondary soft bottom-left blue-edge wrap */}
          <radialGradient id={blEdgeId} cx="4%" cy="62%" r="42%">
            <stop offset="0%" stopColor="#0a40ff" stopOpacity="0.72" />
            <stop offset="52%" stopColor="#001692" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>

          {/* Subtle pure white to cool ice-silver vertical gradient for IX */}
          <linearGradient id={textGradId} x1="60" y1="41" x2="60" y2="81" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#f4f7ff" />
            <stop offset="100%" stopColor="#dce5ff" />
          </linearGradient>
        </defs>

        <g clipPath={`url(#${clipId})`}>
          {/* Deep obsidian black base */}
          <path d={squirclePath} fill="#000000" />

          {/* Diagonal electric cobalt glows matching the reference */}
          <rect x="0" y="0" width="120" height="120" fill={`url(#${trGlowId})`} />
          <rect x="0" y="0" width="120" height="120" fill={`url(#${trEdgeId})`} />
          <rect x="0" y="0" width="120" height="120" fill={`url(#${blGlowId})`} />
          <rect x="0" y="0" width="120" height="120" fill={`url(#${blEdgeId})`} />

          {/* Sharp, flat-ended wide geometric "IX" lettermark */}
          <g fill={`url(#${textGradId})`}>
            {/* I */}
            <rect x="26" y="41" width="15" height="40" />
            {/* X — two crossing wide flat-capped parallelograms */}
            <polygon points="46,41 59.5,41 95,81 81.5,81" />
            <polygon points="81.5,41 95,41 59.5,81 46,81" />
          </g>

          {/* Superscript TM mark */}
          <text
            x="93.5"
            y="36.5"
            fill="#eef2ff"
            fontFamily="Inter, ui-sans-serif, system-ui, -apple-system, sans-serif"
            fontSize="8.8"
            fontWeight="600"
            letterSpacing="-0.02em"
          >
            TM
          </text>
        </g>
      </svg>
    </span>
  );
}

export const Logo = IatxLogo;
export default IatxLogo;
