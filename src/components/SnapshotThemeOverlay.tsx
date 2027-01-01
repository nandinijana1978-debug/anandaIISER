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

function ChristmasOverlay({
  config,
  compact = false,
  idPrefix = 'snapXmas',
}: SnapshotThemeOverlayProps) {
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

function NewYearPartyHat({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const coneGrad = `${idPrefix}ConeGrad`;
  const foilGrad = `${idPrefix}FoilGrad`;
  const pomGrad = `${idPrefix}PomGrad`;
  const shadowId = `${idPrefix}NyHatShadow`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute z-20 ${
        compact
          ? '-top-[34px] -right-[16px] w-[96px] h-[86px]'
          : '-top-[46px] -right-[24px] w-[130px] h-[116px]'
      }`}
    >
      <svg
        viewBox="0 0 160 140"
        className="w-full h-full overflow-visible"
        style={{
          filter: 'drop-shadow(0 14px 20px rgba(0, 0, 0, 0.7))',
          transform: 'rotate(10deg)',
        }}
      >
        <defs>
          <linearGradient id={coneGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="35%" stopColor="#312e81" />
            <stop offset="75%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#090d16" />
          </linearGradient>
          <linearGradient id={foilGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="32%" stopColor="#facc15" />
            <stop offset="70%" stopColor="#ca8a04" />
            <stop offset="100%" stopColor="#854d0e" />
          </linearGradient>
          <radialGradient id={pomGrad} cx="35%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="42%" stopColor="#fde047" />
            <stop offset="85%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </radialGradient>
          <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient base shadow */}
        <ellipse cx="88" cy="116" rx="46" ry="12" fill={`url(#${shadowId})`} />

        {/* Party cone main body */}
        <path
          d="M86 16 L128 108 C112 118, 64 118, 48 108 Z"
          fill={`url(#${coneGrad})`}
        />

        {/* Diagonal metallic gold foil stripes */}
        <path
          d="M74 44 L98 44 L106 62 L82 62 Z"
          fill={`url(#${foilGrad})`}
        />
        <path
          d="M62 72 L112 72 L120 88 L70 88 Z"
          fill={`url(#${foilGrad})`}
        />

        {/* Gilded celebration stars on cone */}
        <polygon points="88,28 90,34 96,35 91,39 93,45 88,41 83,45 85,39 80,35 86,34" fill="#fde047" />
        <polygon points="76,52 77,56 81,57 78,60 79,64 76,61 73,64 74,60 71,57 75,56" fill="#facc15" />
        <polygon points="102,78 103,82 107,83 104,86 105,90 102,87 99,90 100,86 97,83 101,82" fill="#fef08a" />

        {/* Metallic scalloped golden brim */}
        <path
          d="M46 106 C62 120, 114 120, 130 106 C128 114, 110 125, 88 125 C66 125, 48 114, 46 106 Z"
          fill={`url(#${foilGrad})`}
        />

        {/* Starburst streamer pom-pom at tip */}
        <circle cx="86" cy="16" r="10" fill={`url(#${pomGrad})`} />
        {/* Radiating golden celebratory streamers from pom-pom */}
        <path
          d="M86 16 Q96 2, 106 4 Q94 10, 86 16"
          fill="#fde047"
        />
        <path
          d="M86 16 Q76 2, 66 6 Q78 12, 86 16"
          fill="#fef08a"
        />
        <path
          d="M86 16 Q88 -4, 86 -8 Q83 -4, 86 16"
          fill="#facc15"
        />
        <path
          d="M86 16 Q98 14, 110 18 Q96 18, 86 16"
          fill="#ca8a04"
        />
      </svg>
    </div>
  );
}

function CelebrationCrest2027({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const goldMedal = `${idPrefix}GoldMedal`;
  const ribbonGrad = `${idPrefix}RibbonGrad`;
  const enamelGrad = `${idPrefix}EnamelGrad`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute z-20 ${
        compact
          ? '-bottom-[14px] -left-[10px] w-[88px] h-[80px]'
          : '-bottom-[18px] -left-[14px] w-[116px] h-[104px]'
      }`}
    >
      <svg
        viewBox="0 0 130 116"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 14px 20px rgba(0, 0, 0, 0.75))' }}
      >
        <defs>
          <linearGradient id={goldMedal} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="28%" stopColor="#facc15" />
            <stop offset="65%" stopColor="#ca8a04" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
          <linearGradient id={enamelGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </linearGradient>
          <linearGradient id={ribbonGrad} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="45%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
        </defs>

        {/* Backing golden ribbon swallowtails */}
        <polygon points="36,74 18,106 38,100 48,106 42,76" fill="#ca8a04" />
        <polygon points="84,74 102,106 82,100 72,106 78,76" fill="#a16207" />

        {/* Medallion outer starburst rim */}
        <circle cx="60" cy="48" r="40" fill={`url(#${goldMedal})`} />
        {/* Specular inner rim */}
        <circle cx="60" cy="48" r="36" fill="none" stroke="#fef08a" strokeWidth="1.5" />
        {/* Rich obsidian/navy enamel core */}
        <circle cx="60" cy="48" r="33" fill={`url(#${enamelGrad})`} />

        {/* Little top celebratory stars */}
        <polygon points="60,20 62,24 66,25 63,28 64,32 60,30 56,32 57,28 54,25 58,24" fill="#fde047" />
        <polygon points="46,24 47,27 50,27 48,30 49,33 46,31 43,33 44,30 42,27 45,27" fill="#facc15" />
        <polygon points="74,24 75,27 78,27 76,30 77,33 74,31 71,33 72,30 70,27 73,27" fill="#facc15" />

        {/* Year 2027 in gleaming gold */}
        <text
          x="60"
          y="49"
          textAnchor="middle"
          fill={`url(#${goldMedal})`}
          fontSize="18"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
          letterSpacing="0.06em"
          style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.85))' }}
        >
          2027
        </text>

        {/* Mini celebration sparkle flutes icon below */}
        <g transform="translate(60, 60) scale(0.75)">
          <path d="M-8,-6 L-2,4 L-2,8 L-6,8 M-2,8 L2,8 M2,8 L2,4 L8,-6" fill="none" stroke="#fde047" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="-5" cy="-2" r="1.2" fill="#ffffff" />
          <circle cx="5" cy="-2" r="1.2" fill="#ffffff" />
        </g>

        {/* Gilded banner curved ribbon: HAPPY NEW YEAR */}
        <g transform="translate(0, 10)">
          <rect x="14" y="66" width="92" height="18" rx="4" fill={`url(#${ribbonGrad})`} stroke="#fef08a" strokeWidth="0.8" />
          <text
            x="60"
            y="79"
            textAnchor="middle"
            fill="#1e1b4b"
            fontSize="8"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
            letterSpacing="0.12em"
          >
            HAPPY NEW YEAR
          </text>
        </g>
      </svg>
    </div>
  );
}

function NewYearGoldenGarland({
  compact,
  idPrefix,
}: {
  compact: boolean;
  idPrefix: string;
}) {
  const goldGradId = `${idPrefix}NyGarlandGrad`;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute left-0 right-0 z-[15] overflow-visible ${
        compact ? '-top-[5px] h-[16px]' : '-top-[6px] h-[20px]'
      }`}
    >
      <svg
        viewBox="0 0 420 28"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        style={{ filter: 'drop-shadow(0 2px 4px rgba(250, 204, 21, 0.35))' }}
      >
        <defs>
          <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.2" />
            <stop offset="20%" stopColor="#facc15" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="75%" stopColor="#facc15" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#ca8a04" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {/* Shimmering gilded scallop garland ribbon across top */}
        <path
          d="M0 2 Q35 14, 70 4 Q105 16, 140 4 Q175 16, 210 4 Q245 16, 280 4 Q315 14, 350 4 Q385 14, 420 2"
          fill="none"
          stroke={`url(#${goldGradId})`}
          strokeWidth="1.8"
        />
        {/* Delicate golden sparkle drops */}
        <circle cx="35" cy="11" r="1.8" fill="#fef08a" />
        <circle cx="105" cy="13" r="1.8" fill="#ffffff" />
        <circle cx="175" cy="13" r="1.8" fill="#fde047" />
        <circle cx="245" cy="13" r="1.8" fill="#fef08a" />
        <circle cx="315" cy="11" r="1.8" fill="#ffffff" />
        <circle cx="385" cy="11" r="1.8" fill="#fde047" />
      </svg>
    </div>
  );
}

function SparklingFirework({
  className,
  color = '#fde047',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className={className}>
      <g stroke={color} strokeWidth="1.5" strokeLinecap="round">
        <path d="M18 2v10M18 24v10M2 18h10M24 18h10M6.7 6.7l7.1 7.1M22.2 22.2l7.1 7.1M6.7 29.3l7.1-7.1M22.2 13.8l7.1-7.1" />
      </g>
      <circle cx="18" cy="18" r="3" fill="#ffffff" />
      <circle cx="18" cy="5" r="1.2" fill={color} />
      <circle cx="18" cy="31" r="1.2" fill={color} />
      <circle cx="5" cy="18" r="1.2" fill={color} />
      <circle cx="31" cy="18" r="1.2" fill={color} />
    </svg>
  );
}

function NewYearOverlay({
  config,
  compact = false,
  idPrefix = 'snapNy',
}: SnapshotThemeOverlayProps) {
  const showPopper = config.showPartyPopper !== false;
  const showBadge = config.showYearBadge !== false;
  const showConfetti = config.showConfetti !== false;
  const showFireworks = config.showFireworks !== false;

  return (
    <>
      {/* Ambient background celebratory fireworks, stars & confetti flakes (z-0) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden rounded-[inherit] z-0"
      >
        {/* Soft golden stardust vignette sheen */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(rgba(250,204,21,0.22) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />

        {/* Fireworks bursts */}
        {showFireworks && (
          <>
            <SparklingFirework
              color="#fde047"
              className={`absolute opacity-80 drop-shadow-[0_0_12px_rgba(250,204,21,0.6)] ${
                compact ? 'top-3 left-3 w-7 h-7' : 'top-10 left-5 w-10 h-10'
              }`}
            />
            <SparklingFirework
              color="#38bdf8"
              className={`absolute opacity-70 drop-shadow-[0_0_12px_rgba(56,189,248,0.55)] ${
                compact ? 'bottom-10 right-3 w-6 h-6' : 'top-24 right-6 w-9 h-9'
              }`}
            />
            {!compact && (
              <>
                <SparklingFirework
                  color="#e879f9"
                  className="absolute bottom-20 left-4 w-8 h-8 opacity-65 drop-shadow-[0_0_10px_rgba(232,121,249,0.5)]"
                />
                <SparklingFirework
                  color="#facc15"
                  className="absolute top-[48%] right-4 w-7 h-7 opacity-75 drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]"
                />
              </>
            )}
          </>
        )}

        {/* Confetti flakes & ribbons */}
        {showConfetti && (
          <>
            {/* Top golden stars */}
            <GoldStar
              className={`absolute drop-shadow-[0_2px_8px_rgba(250,204,21,0.6)] ${
                compact ? 'top-2 right-12 w-3.5 h-3.5' : 'top-14 right-12 w-4.5 h-4.5'
              }`}
            />
            <GoldStar
              className={`absolute drop-shadow-[0_2px_8px_rgba(250,204,21,0.5)] ${
                compact ? 'top-12 left-1/3 w-3 h-3' : 'top-22 left-10 w-4 h-4'
              }`}
            />
            {!compact && (
              <GoldStar className="absolute bottom-[38%] right-8 w-3.5 h-3.5 opacity-90 drop-shadow-[0_2px_8px_rgba(250,204,21,0.5)]" />
            )}

            {/* Geometric colorful confetti bits */}
            <span
              className={`absolute rounded-sm bg-amber-400 rotate-12 opacity-80 ${
                compact ? 'top-6 left-12 w-2 h-1' : 'top-16 left-24 w-2.5 h-1.5'
              }`}
            />
            <span
              className={`absolute rounded-sm bg-cyan-400 -rotate-45 opacity-75 ${
                compact ? 'bottom-16 left-1/2 w-1.5 h-2.5' : 'bottom-20 left-1/3 w-2 h-3'
              }`}
            />
            <span
              className={`absolute rounded-full bg-pink-400 opacity-75 ${
                compact ? 'top-14 right-1/4 w-2 h-2' : 'top-32 right-1/4 w-2.5 h-2.5'
              }`}
            />
            <span
              className={`absolute rounded-sm bg-emerald-400 rotate-45 opacity-75 ${
                compact ? 'bottom-20 right-10 w-2 h-1' : 'bottom-28 right-14 w-2.5 h-1.5'
              }`}
            />
          </>
        )}
      </div>

      {/* Top golden sparkle garland */}
      {showConfetti && (
        <NewYearGoldenGarland compact={compact} idPrefix={idPrefix} />
      )}

      {/* Tilted New Year celebration cone party hat on top-right */}
      {showPopper && (
        <NewYearPartyHat compact={compact} idPrefix={idPrefix} />
      )}

      {/* Opulent 2027 HAPPY NEW YEAR celebration crest on bottom-left */}
      {showBadge && (
        <CelebrationCrest2027 compact={compact} idPrefix={idPrefix} />
      )}
    </>
  );
}

export function SnapshotThemeOverlay({
  config,
  compact = false,
  idPrefix = 'snapTheme',
}: SnapshotThemeOverlayProps) {
  if (config.themeId === 'christmas') {
    return <ChristmasOverlay config={config} compact={compact} idPrefix={idPrefix} />;
  }
  if (config.themeId === 'new-year') {
    return <NewYearOverlay config={config} compact={compact} idPrefix={idPrefix} />;
  }
  return null;
}
