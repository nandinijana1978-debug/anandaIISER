import type { SnapshotThemeConfig } from '../services/snapshotTheme';

interface SnapshotThemeOverlayProps {
  config: SnapshotThemeConfig;
  compact?: boolean;
  idPrefix?: string;
}

function GeometricSnowflake({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <g
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M16 3v26M3 16h26M6.8 6.8l18.4 18.4M25.2 6.8L6.8 25.2" />
        <path d="M13 6.5l3 3 3-3M13 25.5l3-3 3 3M6.5 13l3 3-3 3M25.5 13l-3 3 3 3" />
      </g>
    </svg>
  );
}

function GoldStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="xmasStarGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff3b0" />
          <stop offset="48%" stopColor="#f5c542" />
          <stop offset="100%" stopColor="#c47f0a" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 16.9 6 20.2l1.3-6.7-5-4.7 6.8-.8L12 1.8z"
        fill="url(#xmasStarGoldGrad)"
      />
    </svg>
  );
}

function GlossyBauble({
  className,
  idPrefix,
}: {
  className?: string;
  idPrefix: string;
}) {
  const gradId = `${idPrefix}BaubleRed`;
  return (
    <svg viewBox="0 0 28 32" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={gradId} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#ff8a8a" />
          <stop offset="32%" stopColor="#e11d2e" />
          <stop offset="78%" stopColor="#990d1b" />
          <stop offset="100%" stopColor="#5a0610" />
        </radialGradient>
      </defs>
      <rect x="11" y="2.2" width="6" height="4.2" rx="1" fill="#eab308" />
      <path
        d="M12.5 2.4c0-1.2 3-1.2 3 0"
        fill="none"
        stroke="#fde68a"
        strokeWidth="1.2"
      />
      <circle cx="14" cy="18.2" r="11.2" fill={`url(#${gradId})`} />
      <ellipse
        cx="10.2"
        cy="13.5"
        rx="3.2"
        ry="1.8"
        transform="rotate(-28 10.2 13.5)"
        fill="#ffffff"
        fillOpacity="0.62"
      />
    </svg>
  );
}

function SantaHatArtwork({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const velvetId = `${idPrefix}HatVelvet`;
  const shadowId = `${idPrefix}HatCrease`;
  const furId = `${idPrefix}HatFur`;
  const pomId = `${idPrefix}HatPom`;
  const dropId = `${idPrefix}HatShadow`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute z-20 ${
        compact
          ? '-top-[30px] -right-[16px] w-[96px] h-[78px]'
          : '-top-[42px] -right-[24px] w-[132px] h-[108px]'
      }`}
    >
      <svg
        viewBox="0 0 180 148"
        className="w-full h-full overflow-visible"
        style={{
          filter: 'drop-shadow(0 12px 14px rgba(0, 0, 0, 0.55))',
          transform: 'rotate(8deg)',
        }}
      >
        <defs>
          <linearGradient id={velvetId} x1="25%" y1="10%" x2="82%" y2="85%">
            <stop offset="0%" stopColor="#ff4646" />
            <stop offset="38%" stopColor="#dc1f26" />
            <stop offset="78%" stopColor="#a60f16" />
            <stop offset="100%" stopColor="#6f060c" />
          </linearGradient>
          <linearGradient id={shadowId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5e050a" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#8c0c12" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#dc1f26" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={furId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#f2f3f5" />
            <stop offset="100%" stopColor="#c7ccd4" />
          </linearGradient>
          <radialGradient id={pomId} cx="36%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="65%" stopColor="#eef0f3" />
            <stop offset="100%" stopColor="#bcc2cb" />
          </radialGradient>
          <radialGradient id={dropId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Soft brim contact shadow */}
        <ellipse
          cx="104"
          cy="115"
          rx="58"
          ry="13"
          transform="rotate(14 104 115)"
          fill={`url(#${dropId})`}
        />

        {/* Drooping red velvet body with natural fold */}
        <path
          d="M28 52 C44 26, 76 12, 98 20 C116 26, 134 52, 152 102 L68 78 C64 56, 56 49, 44 50 C36 51, 31 53, 28 52 Z"
          fill={`url(#${velvetId})`}
        />

        {/* Deep tail crease fold matching plush hat silhouette */}
        <path
          d="M28 52 C48 44, 62 46, 74 62 C82 72, 90 80, 99 84 C74 79, 55 70, 32 58 Z"
          fill={`url(#${shadowId})`}
        />
        <path
          d="M90 22 C84 42, 86 64, 102 82 C110 91, 122 97, 135 100"
          fill="none"
          stroke="#ff8a8a"
          strokeOpacity="0.35"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Subtle underside shadow inside hat bend */}
        <path
          d="M72 78 C98 86, 122 95, 146 108 L142 120 C114 110, 88 100, 64 90 Z"
          fill="#4a070b"
          fillOpacity="0.72"
        />

        {/* Fluffy white fur brim */}
        <path
          d="M62 72 C52 74, 49 90, 60 96 C66 99, 76 103, 92 108 C114 115, 136 124, 148 126 C160 128, 169 116, 164 105 C159 95, 146 91, 132 86 C108 77, 81 69, 62 72 Z"
          fill={`url(#${furId})`}
        />
        {/* Plush brim bottom highlight/shadow contour */}
        <path
          d="M60 92 C86 101, 122 114, 152 122"
          fill="none"
          stroke="#b8bec8"
          strokeOpacity="0.65"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M68 78 C94 84, 128 96, 154 106"
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.95"
          strokeWidth="3.5"
          strokeLinecap="round"
        />

        {/* Fluffy white pom-pom at left drooping tip */}
        <circle cx="24" cy="56" r="18" fill={`url(#${pomId})`} />
        <circle cx="19" cy="50" r="6" fill="#ffffff" fillOpacity="0.75" />
      </svg>
    </div>
  );
}

function FallenSnowCap({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const snowGradId = `${idPrefix}SnowCapGrad`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute left-0 right-0 z-[15] ${
        compact ? '-top-[5px] h-[18px]' : '-top-[7px] h-[22px]'
      }`}
    >
      <svg
        viewBox="0 0 420 32"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.35))' }}
      >
        <defs>
          <linearGradient id={snowGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="68%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
        </defs>
        {/* Left snow drift */}
        <path
          d="M-2 10 C8 2, 26 0, 46 3 C62 5, 76 1, 96 4 C118 7, 134 11, 152 7 C168 4, 184 2, 200 6 C214 9, 224 13, 232 10 C216 14, 198 18, 184 13 C171 9, 156 16, 138 14 C122 12, 110 21, 96 15 C84 10, 72 19, 56 16 C40 13, 28 24, 15 17 C6 12, 0 18, -2 10 Z"
          fill={`url(#${snowGradId})`}
        />
        {/* Mid-right softer snow ridge stopping before the Santa hat */}
        <path
          d="M242 8 C260 2, 280 2, 298 6 C312 9, 326 4, 342 8 C354 11, 362 12, 368 11 C352 15, 336 16, 324 12 C311 8, 296 16, 280 12 C264 9, 252 14, 242 8 Z"
          fill={`url(#${snowGradId})`}
          opacity="0.96"
        />
      </svg>
    </div>
  );
}

function RedGiftBoxes({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const boxRedId = `${idPrefix}GiftRed`;
  const boxRedDarkId = `${idPrefix}GiftRedDark`;
  const ribbonGoldId = `${idPrefix}GiftGold`;
  const ribbonGoldLightId = `${idPrefix}GiftGoldLight`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute z-20 ${
        compact
          ? '-bottom-[12px] -left-[12px] w-[72px] h-[64px]'
          : '-bottom-[16px] -left-[16px] w-[96px] h-[84px]'
      }`}
    >
      <svg
        viewBox="0 0 120 104"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 10px 14px rgba(0, 0, 0, 0.58))' }}
      >
        <defs>
          <linearGradient id={boxRedId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="55%" stopColor="#c81e24" />
            <stop offset="100%" stopColor="#881118" />
          </linearGradient>
          <linearGradient id={boxRedDarkId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#dc2626" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
          <linearGradient id={ribbonGoldId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="48%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#ca8a04" />
          </linearGradient>
          <linearGradient id={ribbonGoldLightId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="100%" stopColor="#eab308" />
          </linearGradient>
        </defs>

        {/* Back taller red gift box */}
        <g transform="rotate(-10 38 56)">
          <rect x="14" y="34" width="48" height="52" rx="4" fill={`url(#${boxRedId})`} />
          {/* Lid */}
          <rect x="10" y="26" width="56" height="13" rx="3" fill="#e11d2e" />
          <rect x="10" y="36" width="56" height="3" fill="#7f1d1d" fillOpacity="0.45" />
          {/* Vertical yellow ribbon */}
          <rect x="33" y="26" width="10" height="60" fill={`url(#${ribbonGoldId})`} />
          {/* Horizontal yellow ribbon */}
          <rect x="14" y="55" width="48" height="8" fill={`url(#${ribbonGoldId})`} />
          {/* Golden yellow bow */}
          <path
            d="M38 26 C26 10, 14 14, 21 26 Z"
            fill={`url(#${ribbonGoldLightId})`}
            stroke="#a16207"
            strokeWidth="1"
          />
          <path
            d="M38 26 C50 10, 62 14, 55 26 Z"
            fill={`url(#${ribbonGoldLightId})`}
            stroke="#a16207"
            strokeWidth="1"
          />
          <circle cx="38" cy="25" r="4.5" fill="#fde047" stroke="#a16207" strokeWidth="1" />
        </g>

        {/* Front smaller overflowing red gift box */}
        <g transform="rotate(8 72 72)">
          <rect x="48" y="54" width="44" height="38" rx="3.5" fill={`url(#${boxRedDarkId})`} />
          {/* Lid */}
          <rect x="45" y="46" width="50" height="11" rx="2.5" fill="#f43f5e" />
          <rect x="45" y="54" width="50" height="2.8" fill="#5e050a" fillOpacity="0.48" />
          {/* Vertical yellow ribbon */}
          <rect x="65.5" y="46" width="9" height="46" fill={`url(#${ribbonGoldId})`} />
          {/* Horizontal yellow ribbon */}
          <rect x="48" y="69" width="44" height="7" fill={`url(#${ribbonGoldId})`} />
          {/* Golden yellow bow */}
          <path
            d="M70 46 C59 32, 49 36, 56 46 Z"
            fill={`url(#${ribbonGoldLightId})`}
            stroke="#a16207"
            strokeWidth="1"
          />
          <path
            d="M70 46 C81 32, 91 36, 84 46 Z"
            fill={`url(#${ribbonGoldLightId})`}
            stroke="#a16207"
            strokeWidth="1"
          />
          <circle cx="70" cy="45" r="4" fill="#fde047" stroke="#a16207" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

export function SnapshotThemeOverlay({
  config,
  compact = false,
  idPrefix = 'snapXmas',
}: SnapshotThemeOverlayProps) {
  if (config.themeId !== 'christmas') return null;

  return (
    <>
      {/* Ambient background snowflakes, stars & baubles (behind card content, z-0) */}
      {config.showOrnaments && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
        >
          {/* Soft evergreen festive vignette sheen */}
          <div
            className="absolute inset-0 opacity-35"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.16) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />

          {/* Top-left snowflake cluster */}
          <GeometricSnowflake
            className={`absolute text-white/40 ${
              compact ? 'top-2.5 left-2 w-6 h-6' : 'top-12 left-4 w-8 h-8'
            }`}
          />
          <GeometricSnowflake
            className={`absolute text-white/25 ${
              compact ? 'bottom-12 right-3 w-5 h-5' : 'top-28 right-5 w-7 h-7'
            }`}
          />
          {!compact && (
            <>
              <GeometricSnowflake className="absolute bottom-24 left-3 w-6 h-6 text-white/20" />
              <GeometricSnowflake className="absolute top-[52%] right-4 w-5 h-5 text-white/25" />
            </>
          )}

          {/* Golden stars inspired by reference festive composition */}
          <GoldStar
            className={`absolute drop-shadow-[0_2px_6px_rgba(250,204,21,0.45)] ${
              compact ? 'top-2 right-12 w-3.5 h-3.5' : 'top-16 right-11 w-4.5 h-4.5'
            }`}
          />
          <GoldStar
            className={`absolute drop-shadow-[0_2px_6px_rgba(250,204,21,0.4)] ${
              compact ? 'top-14 left-1/3 w-2.5 h-2.5' : 'top-24 left-9 w-3.5 h-3.5'
            }`}
          />
          {!compact && (
            <GoldStar className="absolute bottom-[41%] right-8 w-3.5 h-3.5 opacity-90 drop-shadow-[0_2px_6px_rgba(250,204,21,0.4)]" />
          )}

          {/* Glossy red baubles */}
          <GlossyBauble
            idPrefix={`${idPrefix}A`}
            className={`absolute drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)] ${
              compact ? 'top-12 left-2.5 w-4 h-5' : 'top-[32%] left-5 w-6 h-7'
            }`}
          />
          {!compact && (
            <GlossyBauble
              idPrefix={`${idPrefix}B`}
              className="absolute top-[44%] right-6 w-5 h-6 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
            />
          )}
        </div>
      )}

      {/* Fallen snow ridge draping across top border */}
      {config.showSnowCap && (
        <FallenSnowCap compact={compact} idPrefix={idPrefix} />
      )}

      {/* Plush tilted Santa hat perched on top-right corner */}
      {config.showSantaHat && (
        <SantaHatArtwork compact={compact} idPrefix={idPrefix} />
      )}

      {/* Overflowing red gift boxes with golden-yellow ribbons at bottom-left */}
      {config.showGiftBoxes && (
        <RedGiftBoxes compact={compact} idPrefix={idPrefix} />
      )}
    </>
  );
}
