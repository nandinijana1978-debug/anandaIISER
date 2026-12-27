import React from 'react';

/**
 * EduIllustrations2.tsx
 * ----------------------------------------------------------------------------
 * REGENERATED FROM SCRATCH. This replaces the earlier character-illustration
 * version entirely with a different, simpler visual language: bold flat
 * ICONS / LOGOS rather than detailed human-character scenes.
 *
 * Style reference: a set of bold, chunky, minimal-detail flat icons (a
 * briefcase, a coin jar, a hand holding flags, a house with a keyhole, a
 * bear trap) built from a few solid shapes plus a recurring "cutout shine"
 * device — short white diagonal dash-pairs drawn on top of a solid shape to
 * suggest a highlight/glint. These new logos copy that *construction
 * technique* (few solid shapes, one dominant shape + small accessory shapes,
 * shine-cutout dashes) while being original, education/counselling-themed
 * compositions — not traced copies of the reference icons.
 *
 * PALETTE: kept consistent with the rest of this illustration system
 * (red / yellow / blue / ink, zero orange) rather than narrowing to the
 * reference's red-only palette, so these logos stay visually unified with
 * every other illustration already built for this product.
 *
 * THEME HANDLING
 * - `variant="dark" | "light"` swaps the main solid "ink" fill (near-white
 *   on dark surfaces, near-navy on light surfaces).
 * - The shine-cutout dashes are drawn using an approximation of the card's
 *   own background colour (so they read as a "gap" in the solid shape,
 *   exactly like the reference). This is only an approximation — pass
 *   `surfaceColor` explicitly if your actual card background differs from
 *   the defaults below, so the cutout illusion lines up exactly.
 */

export type IllustrationVariant = 'dark' | 'light';

export interface IllustrationProps {
  variant?: IllustrationVariant;
  className?: string;
  size?: number;
  /** Overrides the approximated card-surface colour used for shine-cutout dashes. */
  surfaceColor?: string;
}

const INK: Record<IllustrationVariant, string> = {
  dark: '#F8FAFC',
  light: '#0F172A',
};

const SURFACE_DEFAULT: Record<IllustrationVariant, string> = {
  dark: '#0B0F1A',
  light: '#FFFFFF',
};

const RED = '#DC2626';
const YELLOW = '#EAB308';
const BLUE = '#2563EB';
const TEXT_ON_RED = '#FFFFFF';

const baseSvgProps = (className?: string, size?: number) => ({
  viewBox: '0 0 160 160',
  className,
  width: size,
  height: size,
  'aria-hidden': true as const,
  focusable: false as const,
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
});

/** Two short diagonal "cutout shine" dashes drawn on top of a solid shape. */
const ShineDashes: React.FC<{
  x: number;
  y: number;
  color: string;
  rotate?: number;
  count?: number;
  gap?: number;
}> = ({ x, y, color, rotate = -35, count = 2, gap = 9 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
    {Array.from({ length: count }).map((_, i) => (
      <line
        key={i}
        x1={i * gap}
        y1={0}
        x2={i * gap + 6}
        y2={-7}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
    ))}
  </g>
);

/** A simple head + rounded-shoulder "bust" silhouette, reused by several icons. */
const Bust: React.FC<{
  cx: number;
  cy: number;
  headR: number;
  bodyWidth: number;
  bodyHeight: number;
  fill: string;
}> = ({ cx, cy, headR, bodyWidth, bodyHeight, fill }) => (
  <g>
    <rect
      x={cx - bodyWidth / 2}
      y={cy + headR * 0.35}
      width={bodyWidth}
      height={bodyHeight}
      rx={bodyWidth / 2}
      fill={fill}
    />
    <circle cx={cx} cy={cy} r={headR} fill={fill} />
  </g>
);

/* -------------------------------------------------------------------------- */
/* 1. GroupValueCounsellingIllo                                               */
/* Multiple students / group counselling, read as a high-value, high-ROI      */
/* mentoring group rather than a single tutor-student pair.                  */
/* -------------------------------------------------------------------------- */
export const GroupValueCounsellingIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* rising value/ROI arrow behind the group */}
      <path
        d="M22 70 L54 50 L80 64 L124 24"
        stroke={YELLOW}
        strokeWidth={8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path d="M124 24 L112 26 L122 36 Z" fill={YELLOW} />

      {/* back two busts (group) */}
      <Bust cx={34} cy={96} headR={13} bodyWidth={46} bodyHeight={40} fill={ink} />
      <Bust cx={126} cy={96} headR={13} bodyWidth={46} bodyHeight={40} fill={ink} />

      {/* front / lead bust, emphasised in red */}
      <Bust cx={80} cy={86} headR={18} bodyWidth={66} bodyHeight={54} fill={RED} />
      <ShineDashes x={66} y={122} color={surface} rotate={-40} />

      {/* small value/coin mark, top right */}
      <circle cx={136} cy={40} r={13} fill={BLUE} />
      <line x1={127} y1={40} x2={145} y2={40} stroke={TEXT_ON_RED} strokeWidth={3} strokeLinecap="round" />
      <line x1={136} y1={31} x2={136} y2={49} stroke={TEXT_ON_RED} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. AllInOneHubIllo                                                         */
/* "One page, every college problem solved" — a single tile with a checkmark */
/* badge locked onto its corner.                                             */
/* -------------------------------------------------------------------------- */
export const AllInOneHubIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* the single "hub" tile */}
      <rect x={28} y={24} width={104} height={104} rx={18} fill={ink} />
      <ShineDashes x={44} y={46} color={surface} rotate={-40} />

      {/* small scattered "problem" marks consolidated inside the tile */}
      <circle cx={54} cy={100} r={6} fill={BLUE} />
      <rect x={70} y={94} width={12} height={12} rx={3} fill={YELLOW} />
      <path d="M94 106 L106 94 L108 106 Z" fill={RED} opacity={0.9} />

      {/* checkmark badge, overlapping the bottom-right corner like an "approved" stamp */}
      <circle cx={126} cy={122} r={24} fill={RED} />
      <path
        d="M114 122 L123 131 L140 112"
        stroke={TEXT_ON_RED}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. InstituteInfoIllo                                                       */
/* A campus / institute building with an "info" badge on its corner, for the */
/* eligible-institutes information page.                                     */
/* -------------------------------------------------------------------------- */
export const InstituteInfoIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* pediment roof */}
      <path d="M26 56 L80 24 L134 56 Z" fill={ink} />
      {/* building body */}
      <rect x={32} y={56} width={96} height={70} fill={ink} />
      <ShineDashes x={44} y={92} color={surface} rotate={-40} />
      {/* columns, cut out of the body */}
      <rect x={46} y={64} width={10} height={54} fill={surface} />
      <rect x={75} y={64} width={10} height={54} fill={surface} />
      <rect x={104} y={64} width={10} height={54} fill={surface} />
      {/* base step */}
      <rect x={24} y={126} width={112} height={10} rx={3} fill={ink} />

      {/* "i" info badge, overlapping the top-right corner */}
      <circle cx={126} cy={46} r={22} fill={BLUE} />
      <circle cx={126} cy={36} r={3.4} fill={TEXT_ON_RED} />
      <rect x={122} y={44} width={8} height={18} rx={4} fill={TEXT_ON_RED} />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. NSICGPFlagshipBadgeIllo                                                 */
/* A crowned shield/crest for the NSICGP flagship counselling programme,     */
/* with the programme name lettered directly onto the badge.                */
/* -------------------------------------------------------------------------- */
export const NSICGPFlagshipBadgeIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* small crown above the shield */}
      <path
        d="M66 26 L72 14 L80 24 L88 14 L94 26 Z"
        fill={YELLOW}
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* shield body */}
      <path
        d="M34 30 H126 V72 C126 106 102 128 80 140 C58 128 34 106 34 72 Z"
        fill={RED}
        stroke={ink}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <ShineDashes x={44} y={50} color={surface} rotate={-40} />

      {/* programme name lettered onto the shield */}
      <text
        x={80}
        y={78}
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight={800}
        fontSize={17}
        letterSpacing={0.3}
        fill={TEXT_ON_RED}
      >
        NSICGP
      </text>
      <text
        x={80}
        y={94}
        textAnchor="middle"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight={600}
        fontSize={9}
        letterSpacing={1.4}
        fill={TEXT_ON_RED}
        opacity={0.85}
      >
        FLAGSHIP
      </text>

      {/* ribbon tails below the shield point */}
      <path d="M62 136 L50 156 L66 150 Z" fill={ink} />
      <path d="M98 136 L110 156 L94 150 Z" fill={ink} />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. MentorshipGrowthIllo                                                    */
/* A mentor guiding a mentee — represents "students mentored" without        */
/* printing any specific number.                                             */
/* -------------------------------------------------------------------------- */
export const MentorshipGrowthIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* guidance arc from mentor to mentee */}
      <path
        d="M58 56 C80 40 108 46 120 68"
        stroke={YELLOW}
        strokeWidth={6}
        strokeLinecap="round"
        fill="none"
      />
      <path d="M120 68 L110 62 L116 76 Z" fill={YELLOW} />

      {/* mentor (larger) */}
      <Bust cx={50} cy={92} headR={20} bodyWidth={74} bodyHeight={58} fill={ink} />
      <ShineDashes x={34} y={130} color={surface} rotate={-40} />

      {/* mentee (smaller), in red for emphasis */}
      <Bust cx={122} cy={104} headR={14} bodyWidth={50} bodyHeight={42} fill={RED} />

      {/* small growth sprout between them */}
      <path d="M90 136 C88 122 98 114 106 114 C104 122 100 126 96 128 C102 127 108 130 110 136 Z" fill={BLUE} />
      <rect x={97} y={136} width={5} height={10} fill={ink} opacity={0.0} />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. AdmissionSuccessIllo                                                    */
/* A campus topped by an accepted/approved admission letter — represents    */
/* "students who landed in colleges" without printing any specific count.    */
/* -------------------------------------------------------------------------- */
export const AdmissionSuccessIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* campus base */}
      <rect x={26} y={92} width={108} height={44} rx={6} fill={ink} />
      <ShineDashes x={40} y={118} color={surface} rotate={-40} />
      <rect x={44} y={102} width={10} height={34} fill={surface} />
      <rect x={75} y={102} width={10} height={34} fill={surface} />
      <rect x={106} y={102} width={10} height={34} fill={surface} />
      <path d="M22 92 L80 58 L138 92 Z" fill={ink} />

      {/* accepted letter, tilted, sitting above/overlapping the roofline */}
      <g transform="rotate(-10 92 60)">
        <rect x={60} y={32} width={64} height={46} rx={5} fill={RED} />
        <path
          d="M70 48 L78 56 L92 40"
          stroke={TEXT_ON_RED}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <rect x={70} y={64} width={30} height={5} rx={2.5} fill={TEXT_ON_RED} opacity={0.85} />
      </g>

      {/* small confetti dashes celebrating the outcome */}
      <circle cx={28} cy={40} r={4} fill={BLUE} />
      <path d="M140 42 L148 50" stroke={YELLOW} strokeWidth={4} strokeLinecap="round" />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. FreeVsPaidROIIllo                                                       */
/* A balance scale weighing a hollow "free" tag against a solid coin-stack,  */
/* for Free-vs-Paid / High-ROI guide comparisons.                            */
/* -------------------------------------------------------------------------- */
export const FreeVsPaidROIIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* stand + beam, tipped slightly toward the paid/coin side */}
      <rect x={76} y={60} width={8} height={70} rx={4} fill={ink} />
      <rect x={50} y={128} width={60} height={9} rx={4.5} fill={ink} />
      <path d="M30 58 L130 70" stroke={ink} strokeWidth={6} strokeLinecap="round" />

      {/* left pan: hollow "free" tag, hanging higher (lighter) */}
      <path d="M30 58 L22 86" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      <path d="M8 86 H40 L34 100 H14 Z" fill="none" stroke={ink} strokeWidth={5} strokeLinejoin="round" />
      <circle cx={16} cy={93} r={2.6} fill={ink} />

      {/* right pan: solid coin-stack, hanging lower (heavier / higher value) */}
      <path d="M130 70 L140 104" stroke={ink} strokeWidth={4} strokeLinecap="round" />
      <circle cx={140} cy={112} r={17} fill={RED} />
      <circle cx={140} cy={100} r={14} fill={YELLOW} />
      <line x1={133} y1={100} x2={147} y2={100} stroke={TEXT_ON_RED} strokeWidth={3} strokeLinecap="round" />
      <ShineDashes x={130} y={114} color={surface} rotate={-40} />
    </svg>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. MilestoneFlagIllo                                                       */
/* Generic achievement / milestone marker — direct homage to the reference's */
/* fist-holding-flags composition, re-themed to stay subject-neutral so it   */
/* can be reused anywhere a generic "milestone reached" moment is needed.    */
/* -------------------------------------------------------------------------- */
export const MilestoneFlagIllo: React.FC<IllustrationProps> = ({
  variant = 'dark',
  className,
  size,
  surfaceColor,
}) => {
  const ink = INK[variant];
  const surface = surfaceColor ?? SURFACE_DEFAULT[variant];
  return (
    <svg {...baseSvgProps(className, size)}>
      {/* ground shadow */}
      <ellipse cx={80} cy={138} rx={46} ry={8} fill={ink} opacity={0.25} />

      {/* sleeve / cuff */}
      <rect x={64} y={104} width={32} height={30} rx={8} fill={ink} />
      {/* fist */}
      <circle cx={80} cy={100} r={20} fill={ink} />
      <ShineDashes x={66} y={112} color={surface} rotate={-40} />

      {/* two fanned pennant flags */}
      <path d="M80 86 L40 56 L80 46 Z" fill={RED} />
      <path d="M80 86 L120 50 L80 42 Z" fill="none" stroke={ink} strokeWidth={4} strokeLinejoin="round" />
      <line x1={80} y1={42} x2={80} y2={100} stroke={ink} strokeWidth={5} strokeLinecap="round" />

      <ShineDashes x={52} y={62} color={surface} rotate={-30} count={2} />
    </svg>
  );
};

/**
 * Convenience registry for picking an icon by name without importing each
 * named export individually.
 */
export const EduIllustrations2 = {
  GroupValueCounsellingIllo,
  AllInOneHubIllo,
  InstituteInfoIllo,
  NSICGPFlagshipBadgeIllo,
  MentorshipGrowthIllo,
  AdmissionSuccessIllo,
  FreeVsPaidROIIllo,
  MilestoneFlagIllo,
};

export default EduIllustrations2;

/* -------------------------------------------------------------------------- */
/* Preserved exports for College Decider pre-quiz screens (untouched).        */
/* -------------------------------------------------------------------------- */
export interface EduIlloProps {
  variant?: 'dark' | 'light';
  className?: string;
}

function getPalette(variant: 'dark' | 'light' = 'dark') {
  const isDark = variant === 'dark';
  return {
    ink: isDark ? '#F8FAFC' : '#0F172A',
    hair: isDark ? '#1E293B' : '#0F172A',
    paper: isDark ? '#0F172A' : '#FFFFFF',
    softFill: isDark ? '#1E293B' : '#F1F5F9',
    red: '#DC2626',
    yellow: '#EAB308',
    blue: '#2563EB',
    navy: '#0F172A',
    mutedLine: isDark ? 'rgba(248,250,252,0.22)' : 'rgba(15,23,42,0.16)',
  };
}

/** Preserved for College Decider Mode B card */
export function AdmissionAdmitIllo({ variant = 'dark', className = 'w-full h-auto' }: EduIlloProps) {
  const p = getPalette(variant);
  return (
    <svg viewBox="0 0 220 150" fill="none" className={className} aria-hidden="true" focusable="false">
      <line x1="48" y1="36" x2="56" y2="44" stroke={p.yellow} strokeWidth="2.6" strokeLinecap="round" />
      <line x1="60" y1="24" x2="62" y2="34" stroke={p.red} strokeWidth="2.6" strokeLinecap="round" />
      <line x1="168" y1="26" x2="162" y2="36" stroke={p.blue} strokeWidth="2.6" strokeLinecap="round" />
      <line x1="180" y1="44" x2="170" y2="48" stroke={p.yellow} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="64" r="3" fill={p.blue} />
      <circle cx="182" cy="68" r="3.5" fill={p.red} />
      <line x1="34" y1="130" x2="186" y2="130" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M74 130 C76 96 90 84 110 84 C130 84 144 96 146 130" fill={p.red} stroke={p.ink} strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="110" cy="60" r="16" fill={p.paper} stroke={p.ink} strokeWidth="2.2" />
      <path d="M94 58 C94 42 126 42 126 58 C122 51 102 51 94 58 Z" fill={p.navy} stroke={p.ink} strokeWidth="1.8" />
      <circle cx="104" cy="61" r="1.7" fill={p.ink} />
      <circle cx="116" cy="61" r="1.7" fill={p.ink} />
      <path d="M105 68 Q110 73 115 68" stroke={p.ink} strokeWidth="2" strokeLinecap="round" />
      <path d="M138 96 L158 70" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
      <g transform="rotate(-10 158 58)">
        <rect x="136" y="42" width="44" height="32" rx="4" fill={p.yellow} stroke={p.ink} strokeWidth="2.2" />
        <path d="M136 44 L158 60 L180 44" stroke={p.navy} strokeWidth="2" strokeLinejoin="round" />
        <circle cx="158" cy="60" r="5" fill={p.red} stroke={p.navy} strokeWidth="1.8" />
      </g>
      <path d="M82 96 L58 80" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
      <rect x="34" y="88" width="40" height="24" rx="6" fill={p.blue} stroke={p.ink} strokeWidth="2.2" />
      <path d="M46 100 L51 105 L62 94" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Preserved for College Decider Mode A & Start Confirm */
export function GuidedStartIllo({ variant = 'light', className = 'w-full h-auto' }: EduIlloProps) {
  const p = getPalette(variant);
  return (
    <svg viewBox="0 0 220 150" fill="none" className={className} aria-hidden="true" focusable="false">
      <rect x="38" y="26" width="84" height="100" rx="10" fill={p.paper} stroke={p.ink} strokeWidth="2.2" />
      <rect x="64" y="18" width="32" height="16" rx="5" fill={p.yellow} stroke={p.ink} strokeWidth="2" />
      {[52, 74, 96].map((y, idx) => (
        <g key={y}>
          <circle cx="58" cy={y} r="6.5" fill={idx === 0 ? p.blue : idx === 1 ? p.red : p.yellow} stroke={p.ink} strokeWidth="1.8" />
          <line x1="72" y1={y} x2="108" y2={y} stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      ))}
      <g transform="rotate(28 158 76)">
        <rect x="148" y="34" width="18" height="66" rx="3" fill={p.blue} stroke={p.ink} strokeWidth="2.2" />
        <rect x="148" y="30" width="18" height="12" rx="3" fill={p.red} stroke={p.ink} strokeWidth="2" />
        <path d="M148 100 L157 118 L166 100 Z" fill={p.yellow} stroke={p.ink} strokeWidth="2" strokeLinejoin="round" />
      </g>
      <circle cx="182" cy="40" r="4" fill={p.yellow} />
      <line x1="24" y1="126" x2="196" y2="126" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

/** Preserved for College Decider Privacy & Consent Gate */
export function PrivacyShieldIllo({ variant = 'light', className = 'w-full h-auto' }: EduIlloProps) {
  const p = getPalette(variant);
  return (
    <svg viewBox="0 0 220 150" fill="none" className={className} aria-hidden="true" focusable="false">
      <rect x="44" y="34" width="84" height="94" rx="10" fill={p.yellow} stroke={p.ink} strokeWidth="2.2" />
      <line x1="58" y1="58" x2="102" y2="58" stroke={p.navy} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="58" y1="74" x2="96" y2="74" stroke={p.navy} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="58" y1="90" x2="88" y2="90" stroke={p.navy} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M142 26 L184 42 V74 C184 100 166 118 142 128 C118 118 100 100 100 74 V42 Z"
        fill={p.blue}
        stroke={p.ink}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <rect x="130" y="70" width="24" height="20" rx="4" fill={p.paper} stroke={p.navy} strokeWidth="2" />
      <path d="M135 70 V62 A7 7 0 0 1 149 62 V70" stroke={p.paper} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="142" cy="80" r="2.8" fill={p.red} />
      <circle cx="30" cy="48" r="3.5" fill={p.red} />
      <line x1="24" y1="128" x2="196" y2="128" stroke={p.ink} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
