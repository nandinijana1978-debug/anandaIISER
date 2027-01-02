import type { CareerThumbnailPalette, CareerThumbnailPreset } from '../services/career';

interface CareerThumbnailProps {
  preset: CareerThumbnailPreset;
  palette: CareerThumbnailPalette;
  badge: string;
  title: string;
  tagline?: string;
  type: 'internship' | 'workshop';
  compact?: boolean;
}

export type CareerStickerIconId =
  | 'bulb'
  | 'cursor'
  | 'pencil'
  | 'asterisk'
  | 'smiley'
  | 'slash'
  | 'arrow-up'
  | 'arrow-right'
  | 'arrow-left'
  | 'bauhaus-arch'
  | 'bauhaus-split'
  | 'bauhaus-wave'
  | 'bauhaus-d'
  | 'bauhaus-e'
  | 'bauhaus-f'
  | 'starburst'
  | 'corner-arrows';

export interface CareerStickerIconMeta {
  id: CareerStickerIconId;
  label: string;
  group: 'Sticker Tools' | 'Circle Badges' | 'Modular Geo' | 'Starburst';
  bg: string;
}

export const CAREER_ICON_LIBRARY: CareerStickerIconMeta[] = [
  { id: 'bulb', label: 'Idea Bulb', group: 'Sticker Tools', bg: '#e8e1d5' },
  { id: 'cursor', label: 'Cursor Arrow', group: 'Sticker Tools', bg: '#e8e1d5' },
  { id: 'pencil', label: 'Draft Pencil', group: 'Sticker Tools', bg: '#e8e1d5' },
  { id: 'asterisk', label: 'Blue Asterisk', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'smiley', label: 'Yellow Smile', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'slash', label: 'Bronze Slash', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'arrow-up', label: 'Silver Up Arrow', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'arrow-right', label: 'Orange Right Arrow', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'arrow-left', label: 'Cobalt Left Arrow', group: 'Circle Badges', bg: '#f2ede2' },
  { id: 'bauhaus-arch', label: 'Geo Arch (A)', group: 'Modular Geo', bg: '#ff707d' },
  { id: 'bauhaus-split', label: 'Geo Split (B)', group: 'Modular Geo', bg: '#f0783c' },
  { id: 'bauhaus-wave', label: 'Geo Wave (C)', group: 'Modular Geo', bg: '#f8d03a' },
  { id: 'bauhaus-d', label: 'Geo D', group: 'Modular Geo', bg: '#22b561' },
  { id: 'bauhaus-e', label: 'Geo E', group: 'Modular Geo', bg: '#739ffc' },
  { id: 'bauhaus-f', label: 'Geo F', group: 'Modular Geo', bg: '#ba82fc' },
  { id: 'starburst', label: '8-Point Starburst', group: 'Starburst', bg: '#0b22d8' },
  { id: 'corner-arrows', label: 'Corner Arrows', group: 'Starburst', bg: '#f2f2f0' },
];

/**
 * Reusable pure-SVG icon component replicating the 4 attached design references.
 * Used both inside CareerThumbnails and inside Admin Logo Inventory.
 */
export function CareerStickerIcon({
  id,
  size = 48,
  className = '',
}: {
  id: CareerStickerIconId;
  size?: number;
  className?: string;
}) {
  switch (id) {
    case 'bulb':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <path
            d="M50 8C31.5 8 18 21.5 18 39c0 12.2 6.8 21.6 12.2 27.6 2.8 3.1 4.2 6.1 4.5 9.6l.6 8.3c.4 5 4.4 8.5 9.5 8.5h10.4c5.1 0 9.1-3.5 9.5-8.5l.6-8.3c.3-3.5 1.7-6.5 4.5-9.6C75.2 60.6 82 51.2 82 39 82 21.5 68.5 8 50 8Z"
            fill="#ff5b35"
          />
          <path
            d="M50 17c-13.2 0-23 9.7-23 22.3 0 9.3 5.2 16.5 9.6 21.2 2.9 3.1 4.6 6.4 4.9 10.2h17c.3-3.8 2-7.1 4.9-10.2 4.4-4.7 9.6-11.9 9.6-21.2C73 26.7 63.2 17 50 17Z"
            stroke="#111111"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path
            d="M44.5 70.5 39.5 45c-1.8-6.4 5.5-9.5 9.2-4.1 2.2 3.2 1.3 8.8 1.3 8.8s-.9-5.6 1.3-8.8c3.7-5.4 11-2.3 9.2 4.1l-5 25.5"
            stroke="#111111"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="38" y="70.5" width="24" height="6.8" rx="3" stroke="#111111" strokeWidth="3.8" fill="#ff5b35" />
          <rect x="40" y="77.2" width="20" height="6.6" rx="3" stroke="#111111" strokeWidth="3.8" fill="#ff5b35" />
          <path d="M44 83.8h12v1.6a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 44 85.4v-1.6Z" stroke="#111111" strokeWidth="3.6" fill="#ff5b35" />
        </svg>
      );

    case 'cursor':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <path
            d="M27 10 85 59c3.8 3.2 2.4 9.5-2.5 10.6l-18.8 4.2 8.9 16.5c2 3.7.4 8.3-3.4 10l-9.3 4.2c-3.8 1.7-8.2.1-10.1-3.6L41 84.4l-14.2 11c-4 3.1-9.8.4-10.2-4.6L16 17c-.4-6.4 6.1-10.9 11-7Z"
            fill="#a78bfa"
          />
          <path
            d="M27 21 75 61.5l-21.5 4.8 9.8 18.2-9 4.1-9.8-18.2-16 12.6L27 21Z"
            stroke="#111111"
            strokeWidth="4.4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'pencil':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <path
            d="M68.5 9.5c5.8-5.8 15.2-5.8 21 0 5.8 5.8 5.8 15.2 0 21L38.2 81.8c-1.8 1.8-4.1 3.1-6.6 3.7l-17.8 4.5c-5.8 1.5-11.2-3.8-9.7-9.7l4.5-17.8c.6-2.5 1.9-4.8 3.7-6.6L68.5 9.5Z"
            fill="#22c55e"
          />
          <path
            d="M64.5 18.5 81 35l-45 45-21 5.5 5.5-21 44-46Z"
            stroke="#111111"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <path d="M56.5 26.5 73 43M21 64.5 35.5 79M16.5 76.5l7 7" stroke="#111111" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M29.5 72.5 64 38M25 68 59.5 33.5" stroke="#111111" strokeWidth="3" strokeLinecap="round" />
          <path d="M64.5 18.5c3.8-3.8 10.2-3.8 14 0l2.5 2.5c3.8 3.8 3.8 10.2 0 14" stroke="#111111" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    case 'asterisk':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#3b82f6" />
          <g stroke="#0c0c0c" strokeWidth="10.5" strokeLinecap="butt">
            <line x1="50" y1="12" x2="50" y2="88" />
            <line x1="17" y1="31" x2="83" y2="69" />
            <line x1="83" y1="31" x2="17" y2="69" />
          </g>
        </svg>
      );

    case 'smiley':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#fcd34d" />
          <circle cx="50" cy="50" r="35" stroke="#0c0c0c" strokeWidth="8.5" />
          <circle cx="40" cy="40" r="5.5" fill="#0c0c0c" />
          <circle cx="62" cy="43" r="5.5" fill="#0c0c0c" />
          <path d="M32 54c4 15 24 20 34 8" stroke="#0c0c0c" strokeWidth="8" strokeLinecap="butt" />
        </svg>
      );

    case 'slash':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#b48a4f" />
          <line x1="18" y1="28" x2="82" y2="72" stroke="#0c0c0c" strokeWidth="11" />
        </svg>
      );

    case 'arrow-up':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#b4b9be" />
          <g stroke="#0c0c0c" strokeWidth="10" strokeLinecap="butt" strokeLinejoin="miter">
            <line x1="57" y1="84" x2="42" y2="23" />
            <path d="M22 48c12-4 18-13 20-25 7 10 18 16 32 16" fill="none" />
          </g>
        </svg>
      );

    case 'arrow-right':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#f05a28" />
          <g stroke="#0c0c0c" strokeWidth="10" fill="none">
            <line x1="15" y1="40" x2="77" y2="60" />
            <path d="M53 27c2 14 11 26 24 33-14 4-23 13-29 24" />
          </g>
        </svg>
      );

    case 'arrow-left':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <circle cx="50" cy="50" r="46" fill="#2563eb" />
          <g stroke="#0c0c0c" strokeWidth="10" fill="none">
            <line x1="85" y1="40" x2="23" y2="60" />
            <path d="M47 27c-2 14-11 26-24 33 14 4 23 13 29 24" />
          </g>
        </svg>
      );

    case 'bauhaus-arch':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#ff707d" />
          <path d="M16 54a34 34 0 0 1 68 0H16Z" fill="#5e0305" />
          <path d="M16 54a34 34 0 0 1 34 34H16V54Z" fill="#5e0305" />
          <path d="M84 54a34 34 0 0 0-34 34h34V54Z" fill="#5e0305" />
        </svg>
      );

    case 'bauhaus-split':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#f0783c" />
          <path d="M14 14a36 36 0 0 1 36 36H14V14Z" fill="#520802" />
          <path d="M50 14a36 36 0 0 1 36 36H50V14Z" fill="#520802" />
          <path d="M14 50a36 36 0 0 1 36 36H14V50Z" fill="#520802" />
          <path d="M50 50a36 36 0 0 1 36 36H50V50Z" fill="#520802" />
        </svg>
      );

    case 'bauhaus-wave':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#f8d03a" />
          <path d="M54 14H86A36 36 0 0 1 50 50A36 36 0 0 1 86 86H54A36 36 0 0 1 18 50A36 36 0 0 1 54 14Z" fill="#593b00" />
        </svg>
      );

    case 'bauhaus-d':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#22b561" />
          <path d="M16 14A36 36 0 0 1 52 50A36 36 0 0 1 16 86V14Z" fill="#04330c" />
          <path d="M52 14A36 36 0 0 1 88 50A36 36 0 0 1 52 86V14Z" fill="#04330c" />
        </svg>
      );

    case 'bauhaus-e':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#739ffc" />
          <path d="M14 14A36 36 0 0 1 50 50A36 36 0 0 1 14 86V14Z" fill="#05136e" />
          <path d="M52 14H86A36 36 0 0 1 52 50V14Z" fill="#05136e" />
          <path d="M52 50A36 36 0 0 1 86 86H52V50Z" fill="#05136e" />
        </svg>
      );

    case 'bauhaus-f':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#ba82fc" />
          <path d="M50 14H86A36 36 0 0 1 50 50A36 36 0 0 0 14 86V50A36 36 0 0 1 50 14Z" fill="#320561" />
          <path d="M50 50A36 36 0 0 1 86 86H50V50Z" fill="#320561" />
        </svg>
      );

    case 'starburst':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#0b22d8" />
          <polygon
            points="50,4 58,31 82,18 68,42 96,50 68,58 82,82 58,69 50,96 42,69 18,82 32,58 4,50 32,42 18,18 42,31"
            fill="#f24a0d"
          />
          <circle cx="50" cy="50" r="8" fill="#f5f5f3" />
        </svg>
      );

    case 'corner-arrows':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" className={className} aria-hidden="true">
          <rect width="100" height="100" rx="8" fill="#f2f2f0" />
          <g stroke="#f24a0d" strokeWidth="6" strokeLinecap="square" strokeLinejoin="miter">
            <path d="M12 12 28 28M28 16v12H16" />
            <path d="M88 12 72 28M72 16v12h12" />
            <path d="M12 88 28 72M28 84V72H16" />
            <path d="M88 88 72 72M72 84V72h12" />
          </g>
          <circle cx="50" cy="50" r="14" stroke="#0b22d8" strokeWidth="7" fill="none" />
        </svg>
      );
  }
}

/**
 * Code-generated workshop & internship thumbnails replicating the 4 attached references:
 * 1. 'sticker-trio'  -> Warm cream sticker poster with orange Bulb, purple Cursor & green Pencil
 * 2. 'badge-grid'    -> Bold circular colored badges with chunky black geometric icons
 * 3. 'bauhaus-tile'  -> Duotone modular geometric poster (A/B/C/D/E/F style)
 * 4. 'nordic-star'   -> High-contrast 8-point starburst + corner directional arrows
 */
export function CareerThumbnail({
  preset,
  palette,
  badge,
  title,
  tagline,
  type,
  compact = false,
}: CareerThumbnailProps) {
  const label = (badge || (type === 'workshop' ? 'WORKSHOP' : 'INTERNSHIP')).toUpperCase();
  const shortLine = (tagline || (type === 'workshop' ? 'Creative Career Workshop' : 'Anand IISER Track')).slice(0, 38);

  // 1. Replicates Image 1 (Bulb + Cursor + Pencil Stickers on cream)
  if (preset === 'sticker-trio') {
    const bg = palette === 'cobalt' ? '#dce7ff' : palette === 'emerald' ? '#dff5e8' : palette === 'lavender' ? '#ede4ff' : palette === 'coral' ? '#fae3e3' : palette === 'amber' ? '#faf0cf' : '#e8e1d5';
    return (
      <div
        className="relative w-full aspect-[16/10] overflow-hidden select-none flex flex-col justify-between p-2.5 sm:p-3"
        style={{ backgroundColor: bg }}
      >
        {/* Top editorial mono label */}
        <div className="flex items-center justify-between text-[7px] sm:text-[8px] font-mono uppercase tracking-[0.12em] text-neutral-900/80 z-10">
          <span className="truncate max-w-[66%]">{label}</span>
          <span className="font-bold">IX</span>
        </div>

        {/* Center Trio Sticker Icons */}
        <div className="relative flex-1 flex items-center justify-center my-auto">
          <div className="relative flex items-center justify-center w-full h-full">
            <div className="absolute -translate-x-[36%] translate-y-[10%] -rotate-[12deg] drop-shadow-[0_3px_4px_rgba(0,0,0,0.08)]">
              <CareerStickerIcon id="cursor" size={compact ? 38 : 66} />
            </div>
            <div className="relative z-10 -translate-y-[12%] -rotate-[5deg] drop-shadow-[0_4px_6px_rgba(0,0,0,0.08)]">
              <CareerStickerIcon id="bulb" size={compact ? 42 : 74} />
            </div>
            <div className="absolute translate-x-[38%] translate-y-[12%] rotate-[6deg] drop-shadow-[0_3px_4px_rgba(0,0,0,0.08)]">
              <CareerStickerIcon id="pencil" size={compact ? 38 : 66} />
            </div>
          </div>
        </div>

        {/* Bottom right mono caption */}
        <div className="flex items-center justify-end text-[6.5px] sm:text-[8px] font-mono uppercase tracking-[0.1em] text-neutral-900/75 z-10">
          <span className="truncate max-w-[92%]">{shortLine}</span>
        </div>
      </div>
    );
  }

  // 2. Replicates Image 2 ("No Plan" bold colored circles with chunky black icons)
  if (preset === 'badge-grid') {
    const bg = palette === 'cobalt' ? '#eaf0ff' : palette === 'emerald' ? '#eaf7f0' : palette === 'lavender' ? '#f3ecff' : palette === 'coral' ? '#fceceb' : '#f3efe5';
    const circles: CareerStickerIconId[] = ['asterisk', 'smiley', 'slash', 'arrow-up', 'arrow-right', 'arrow-left'];
    return (
      <div
        className="relative w-full aspect-[16/10] overflow-hidden select-none flex flex-col justify-between p-2 sm:p-3"
        style={{ backgroundColor: bg }}
      >
        <div className="flex items-center justify-between text-[7px] sm:text-[8.5px] font-black uppercase tracking-tight text-neutral-950 z-10 leading-none">
          <span className="truncate max-w-[70%]">{label}</span>
          <span className="h-3 w-3 sm:h-4 sm:w-4 rounded-full border-[1.5px] border-neutral-950 flex items-center justify-center text-[6px]">
            •
          </span>
        </div>

        {/* 3×2 Bold Circle Icon Grid */}
        <div className="grid grid-cols-3 gap-1 sm:gap-2 place-items-center flex-1 py-1">
          {circles.map((iconId) => (
            <CareerStickerIcon key={iconId} id={iconId} size={compact ? 25 : 44} />
          ))}
        </div>

        <div className="text-[6.5px] sm:text-[7.5px] font-semibold tracking-tight text-neutral-900/80 truncate border-t border-neutral-900/10 pt-1">
          {title} — Anand IISER
        </div>
      </div>
    );
  }

  // 3. Replicates Image 3 (Bauhaus / Modular Geo duotone poster)
  if (preset === 'bauhaus-tile') {
    const geoMap: Record<CareerThumbnailPalette, { icon: CareerStickerIconId; bg: string; ink: string }> = {
      coral: { icon: 'bauhaus-arch', bg: '#ff707d', ink: '#5e0305' },
      amber: { icon: 'bauhaus-wave', bg: '#f8d03a', ink: '#593b00' },
      emerald: { icon: 'bauhaus-d', bg: '#22b561', ink: '#04330c' },
      cobalt: { icon: 'bauhaus-e', bg: '#739ffc', ink: '#05136e' },
      lavender: { icon: 'bauhaus-f', bg: '#ba82fc', ink: '#320561' },
      cream: { icon: 'bauhaus-split', bg: '#f0783c', ink: '#520802' },
    };
    const chosen = geoMap[palette] || geoMap.coral;
    const isDarkRight = palette === 'cobalt' || palette === 'emerald';
    return (
      <div
        className="relative w-full aspect-[16/10] overflow-hidden select-none flex items-stretch p-2.5 sm:p-3 gap-2"
        style={{ backgroundColor: chosen.bg, color: chosen.ink }}
      >
        <div className="flex-1 min-w-0 flex flex-col justify-between z-10">
          <div className="text-[6.5px] sm:text-[7.5px] font-bold uppercase tracking-[0.14em] opacity-75">
            {label}
          </div>
          <div className="space-y-0.5 my-auto">
            <div className={`font-black tracking-tight leading-[1.05] line-clamp-2 ${compact ? 'text-[11px]' : 'text-[17px]'}`}>
              {title || (type === 'workshop' ? 'Creative' : 'Focused')}
            </div>
            {!compact && (
              <p className="text-[8.5px] leading-snug opacity-80 line-clamp-2">
                {shortLine}
              </p>
            )}
          </div>
          <div className="text-[6.5px] sm:text-[7.5px] font-bold opacity-65">Anand IISER</div>
        </div>

        <div className="shrink-0 flex items-center justify-center">
          <CareerStickerIcon
            id={chosen.icon}
            size={compact ? 52 : 98}
            className={isDarkRight ? 'rounded-md' : 'rounded-md'}
          />
        </div>
      </div>
    );
  }

  // 4. Replicates Image 4 (Nordic Starburst + Corner Diagonal Arrows)
  const isOrange = palette === 'coral' || palette === 'cream';
  const isYellow = palette === 'amber';
  const starBg = isYellow ? '#fbbe3d' : isOrange ? '#f24a0d' : '#0b22d8';
  const starFill = isYellow ? '#0b22d8' : isOrange ? '#f5f5f3' : '#f24a0d';
  const textFill = isYellow ? '#0b22d8' : isOrange ? '#0b22d8' : '#ffffff';
  const arrowFill = isYellow ? '#f24a0d' : isOrange ? '#fbbe3d' : '#fbbe3d';

  return (
    <div
      className="relative w-full aspect-[16/10] overflow-hidden select-none flex items-center justify-center p-2.5"
      style={{ backgroundColor: starBg }}
    >
      {/* Corner Directional Arrows */}
      <svg className="pointer-events-none absolute inset-0 w-full h-full" viewBox="0 0 160 100" fill="none" aria-hidden="true">
        <g stroke={arrowFill} strokeWidth="2.8" strokeLinecap="square">
          <path d="M8 8 18 18M18 11v7h-7" />
          <path d="M152 8 142 18M142 11v7h7" />
          <path d="M8 92 18 82M18 89v-7h-7" />
          <path d="M152 92 142 82M142 89v-7h7" />
        </g>
        {/* Bold 8-Point Starburst */}
        <polygon
          points="80,4 89,31 113,15 99,42 134,50 99,58 113,85 89,69 80,96 71,69 47,85 61,58 26,50 61,42 47,15 71,31"
          fill={starFill}
        />
      </svg>

      {/* Center Bold Badge Text */}
      <div
        className="relative z-10 text-center max-w-[74%] px-1.5"
        style={{ color: textFill }}
      >
        <div className={`font-black uppercase leading-none tracking-tight ${compact ? 'text-[7px]' : 'text-[10.5px]'}`}>
          {label}
        </div>
        {!compact && (
          <div className="mt-1 text-[8px] font-bold opacity-95 line-clamp-1">
            {title}
          </div>
        )}
      </div>
    </div>
  );
}
