import { useState } from 'react';
import { ExternalLink, FileText, HardDrive, Link2, Plus } from 'lucide-react';
import {
  isValidResourceCardUrl,
  type ResourceCardButton,
  type ResourceCardDesign,
  type ResourceCardTheme,
} from '../services/sharedResourceCards';

export interface SharedResourceCardViewProps {
  title: string;
  description: string;
  design: ResourceCardDesign;
  theme: ResourceCardTheme;
  buttons: ResourceCardButton[];
  metaLabel?: string;
  /** Preview mode keeps tabs/radio selectors interactive while disabling outbound navigation */
  preview?: boolean;
}

function CardLinkAction({
  button,
  preview,
  className,
  children,
}: {
  button: ResourceCardButton;
  preview?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const validUrl = isValidResourceCardUrl(button.url);
  if (preview || !validUrl) {
    return (
      <span
        className={`${className} ${!validUrl && !preview ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {children}
      </span>
    );
  }
  return (
    <a
      href={button.url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
    </a>
  );
}

/** Crisp shaded metallic crown emblem matching the top-left reference card */
function ChromeCrownIcon({ isWhite }: { isWhite: boolean }) {
  const stroke = isWhite ? '#3F3F46' : '#E4E4E7';
  const id = isWhite ? 'crown-grad-light' : 'crown-grad-dark';
  return (
    <svg
      width="68"
      height="50"
      viewBox="0 0 68 50"
      fill="none"
      aria-hidden="true"
      className="mx-auto block shrink-0 drop-shadow-[0_6px_12px_rgba(0,0,0,0.16)]"
    >
      <defs>
        <linearGradient id={id} x1="6" y1="6" x2="60" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isWhite ? '#FFFFFF' : '#F4F4F5'} />
          <stop offset="38%" stopColor={isWhite ? '#E4E4E7' : '#D4D4D8'} />
          <stop offset="72%" stopColor={isWhite ? '#A1A1AA' : '#71717A'} />
          <stop offset="100%" stopColor={isWhite ? '#F4F4F5' : '#A1A1AA'} />
        </linearGradient>
      </defs>
      {/* Subtle 3D side extrusion */}
      <path
        d="M12.5 39.5L7.5 17L24 25L36.5 6.5L47 24L63 16.5L56.5 39.5L53 43.5H15.5L12.5 39.5Z"
        fill={isWhite ? '#B4B4BC' : '#3F3F46'}
        stroke={stroke}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Front metallic crown face */}
      <path
        d="M10 38L5 15L22.5 23.5L34 4.5L45.5 23.5L63 15L58 38C57.6 39.7 56.1 40.8 54.4 40.8H13.6C11.9 40.8 10.4 39.7 10 38Z"
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Base trim line */}
      <path
        d="M12.5 35.2H55.5"
        stroke={isWhite ? '#71717A' : '#52525B'}
        strokeWidth="1.1"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

/** Crisp shaded metallic starburst/clover emblem matching the bottom-right reference card */
function ChromeStarburstIcon({ isWhite }: { isWhite: boolean }) {
  const stroke = isWhite ? '#3F3F46' : '#E4E4E7';
  const id = isWhite ? 'star-grad-light' : 'star-grad-dark';
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="block shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.14)]"
    >
      <defs>
        <linearGradient id={id} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isWhite ? '#FFFFFF' : '#F4F4F5'} />
          <stop offset="45%" stopColor={isWhite ? '#E4E4E7' : '#D4D4D8'} />
          <stop offset="85%" stopColor={isWhite ? '#A1A1AA' : '#71717A'} />
          <stop offset="100%" stopColor={isWhite ? '#F4F4F5' : '#A1A1AA'} />
        </linearGradient>
      </defs>
      {/* Subtle 3D back bevel */}
      <path
        d="M25.5 7.5C27.5 4.2 32.5 5.4 32.7 9.2L32.9 13.8L37.2 12.1C40.7 10.7 44 14.5 42 17.8L39.6 21.7L43.5 24C46.8 25.9 45.6 31 41.8 31.3L37.3 31.6L39 35.8C40.4 39.3 36.6 42.6 33.3 40.6L29.4 38.2L27.1 42.1C25.2 45.4 20.1 44.2 19.8 40.4L19.5 35.9L15.3 37.6C11.8 39 8.5 35.2 10.5 31.9L12.9 28L9 25.7C5.7 23.8 6.9 18.7 10.7 18.4L15.2 18.1L13.5 13.9C12.1 10.4 15.9 7.1 19.2 9.1L23.1 11.5L25.5 7.5Z"
        fill={isWhite ? '#B4B4BC' : '#3F3F46'}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Front metallic face */}
      <path
        d="M23.5 5.5C25.5 2.2 30.5 3.4 30.7 7.2L30.9 11.8L35.2 10.1C38.7 8.7 42 12.5 40 15.8L37.6 19.7L41.5 22C44.8 23.9 43.6 29 39.8 29.3L35.3 29.6L37 33.8C38.4 37.3 34.6 40.6 31.3 38.6L27.4 36.2L25.1 40.1C23.2 43.4 18.1 42.2 17.8 38.4L17.5 33.9L13.3 35.6C9.8 37 6.5 33.2 8.5 29.9L10.9 26L7 23.7C3.7 21.8 4.9 16.7 8.7 16.4L13.2 16.1L11.5 11.9C10.1 8.4 13.9 5.1 17.2 7.1L21.1 9.5L23.5 5.5Z"
        fill={`url(#${id})`}
        stroke={stroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getHostnameLabel(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'HTTPS Link';
  }
}

export function SharedResourceCardView({
  title,
  description,
  design,
  theme,
  buttons,
  metaLabel,
  preview = false,
}: SharedResourceCardViewProps) {
  const isWhite = theme === 'white';
  const safeTitle = title.trim() || 'Untitled Resource Card';
  const safeDesc =
    description.trim() ||
    (preview ? 'Write a short explanation telling students what this card and its links provide.' : '');
  const safeButtons: ResourceCardButton[] =
    buttons.length > 0
      ? buttons.slice(0, 3)
      : [{ id: 'fallback', label: 'Open Resource', note: '', url: '' }];

  const [selectedIdx, setSelectedIdx] = useState(0);
  const activeIdx = Math.min(selectedIdx, safeButtons.length - 1);
  const activeButton = safeButtons[activeIdx];

  // Crisp moderate corner radius matching the reference image (never bulky rounded-3xl)
  const shellClass = isWhite
    ? 'bg-white border border-[#E4E4E7] text-[#0A0A0B] shadow-[0_12px_32px_-20px_rgba(15,23,42,0.22)]'
    : 'bg-[#121215] border border-white/[0.12] text-white shadow-[0_16px_40px_-20px_rgba(0,0,0,0.85)]';

  const badgeClass = isWhite
    ? 'bg-[#0A0A0B] text-white'
    : 'bg-white text-[#0A0A0B]';

  const pinkButtonClass =
    'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-[#F59BF8] hover:bg-[#EE84F2] text-[#0A0A0B] text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer';

  const solidContrastButtonClass = isWhite
    ? 'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-[#0A0A0B] hover:bg-zinc-800 text-white text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer'
    : 'w-full inline-flex items-center justify-center gap-2 px-4 h-[44px] rounded-[10px] bg-white hover:bg-zinc-200 text-[#0A0A0B] text-[13px] font-semibold tracking-[-0.01em] transition-colors cursor-pointer';

  const secondaryRowBtnClass = isWhite
    ? 'w-full inline-flex items-center justify-center gap-1.5 px-3.5 h-[38px] rounded-[9px] bg-[#F4F4F5] hover:bg-[#E4E4E7] border border-[#E4E4E7] text-[#0A0A0B] text-xs font-semibold transition-colors cursor-pointer'
    : 'w-full inline-flex items-center justify-center gap-1.5 px-3.5 h-[38px] rounded-[9px] bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-zinc-100 text-xs font-semibold transition-colors cursor-pointer';

  // DESIGN 1 (`banner` ID): Crown Spotlight (Top-Left reference card)
  if (design === 'banner') {
    return (
      <article className={`w-full rounded-[14px] p-5 sm:p-6 flex flex-col justify-between gap-5 ${shellClass}`}>
        <div className="space-y-3.5 text-center">
          <div className="pt-1 pb-0.5">
            <ChromeCrownIcon isWhite={isWhite} />
          </div>

          <div className="flex justify-center">
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none ${badgeClass}`}
            >
              {metaLabel || 'SHARED RESOURCE'}
            </span>
          </div>

          <h3
            className={`font-display text-[21px] sm:text-[23px] font-semibold tracking-[-0.025em] leading-[1.2] break-words ${
              isWhite ? 'text-[#0A0A0B]' : 'text-white'
            }`}
          >
            {safeTitle}
          </h3>

          {safeDesc && (
            <p
              className={`text-[12.5px] sm:text-[13px] leading-[1.55] max-w-[94%] mx-auto break-words ${
                isWhite ? 'text-[#71717A]' : 'text-zinc-400'
              }`}
            >
              {safeDesc}
            </p>
          )}
        </div>

        <div className="space-y-2">
          {safeButtons.map((btn, idx) => {
            const label = btn.label.trim() || `Open Link ${idx + 1}`;
            return (
              <div key={btn.id || idx} className="space-y-1">
                <CardLinkAction
                  button={btn}
                  preview={preview}
                  className={idx === 0 ? pinkButtonClass : secondaryRowBtnClass}
                >
                  <span className="truncate">{label}</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </CardLinkAction>
                {btn.note.trim() && (
                  <p
                    className={`text-[11px] text-center leading-snug break-words ${
                      isWhite ? 'text-[#71717A]' : 'text-zinc-400'
                    }`}
                  >
                    {btn.note.trim()}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </article>
    );
  }

  // DESIGN 2 (`compact` ID): Spec Selector Card (Bottom-Left reference card)
  if (design === 'compact') {
    const activeLabel = activeButton.label.trim() || `Link ${activeIdx + 1}`;
    const hostLabel = getHostnameLabel(activeButton.url);
    return (
      <article className={`w-full rounded-[14px] p-5 flex flex-col justify-between gap-4 ${shellClass}`}>
        <div className="space-y-3.5">
          {/* Header */}
          <div className="space-y-1">
            <h3
              className={`font-display text-[16px] font-semibold tracking-[-0.015em] leading-snug break-words ${
                isWhite ? 'text-[#0A0A0B]' : 'text-white'
              }`}
            >
              {safeTitle}
            </h3>
            {safeDesc && (
              <p
                className={`text-[12px] leading-relaxed break-words ${
                  isWhite ? 'text-[#71717A]' : 'text-zinc-400'
                }`}
              >
                {safeDesc}
              </p>
            )}
          </div>

          {/* Radio selector rows (choose any of the 1-3 links) */}
          <div className="space-y-2">
            {safeButtons.map((btn, idx) => {
              const selected = idx === activeIdx;
              const rowLabel = btn.label.trim() || `Option ${idx + 1}`;
              return (
                <button
                  key={btn.id || idx}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className="w-full flex items-center justify-between gap-2.5 text-left py-1 cursor-pointer group"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-[16px] h-[16px] rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        selected
                          ? isWhite
                            ? 'border-[#0A0A0B]'
                            : 'border-white'
                          : isWhite
                            ? 'border-[#D4D4D8] group-hover:border-[#71717A]'
                            : 'border-zinc-600 group-hover:border-zinc-400'
                      }`}
                    >
                      {selected && (
                        <span
                          className={`w-[8px] h-[8px] rounded-full ${
                            isWhite ? 'bg-[#0A0A0B]' : 'bg-white'
                          }`}
                        />
                      )}
                    </span>
                    <span
                      className={`text-[13px] truncate ${
                        selected
                          ? isWhite
                            ? 'text-[#0A0A0B] font-medium'
                            : 'text-white font-medium'
                          : isWhite
                            ? 'text-[#71717A]'
                            : 'text-zinc-400'
                      }`}
                    >
                      {rowLabel}
                    </span>
                    {idx === 0 && safeButtons.length > 1 && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-bold leading-none shrink-0 ${badgeClass}`}
                      >
                        Suggested
                      </span>
                    )}
                  </span>
                  <span
                    className={`text-[12px] font-mono tabular-nums shrink-0 ${
                      selected
                        ? isWhite
                          ? 'text-[#0A0A0B] font-semibold'
                          : 'text-white font-semibold'
                        : isWhite
                          ? 'text-[#71717A]'
                          : 'text-zinc-500'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Hairline divider + icon metadata rows */}
          <div
            className={`pt-3.5 border-t space-y-2.5 text-[12px] ${
              isWhite ? 'border-[#E4E4E7]' : 'border-white/[0.1]'
            }`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <FileText
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    isWhite ? 'text-[#52525B]' : 'text-zinc-400'
                  }`}
                  aria-hidden="true"
                />
                <span className={isWhite ? 'text-[#52525B]' : 'text-zinc-400'}>
                  Details:{' '}
                  <strong className={isWhite ? 'text-[#0A0A0B] font-medium' : 'text-zinc-100 font-medium'}>
                    {activeButton.note.trim() || 'External web resource'}
                  </strong>
                </span>
              </div>
              <CardLinkAction
                button={activeButton}
                preview={preview}
                className={`underline underline-offset-2 text-[11.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isWhite
                    ? 'text-[#7C3AED] hover:text-[#5B21B6]'
                    : 'text-[#E879F9] hover:text-[#F5D0FE]'
                }`}
              >
                Open link
              </CardLinkAction>
            </div>

            <div className="flex items-center gap-2">
              <HardDrive
                className={`w-3.5 h-3.5 shrink-0 ${isWhite ? 'text-[#52525B]' : 'text-zinc-400'}`}
                aria-hidden="true"
              />
              <span className={isWhite ? 'text-[#52525B]' : 'text-zinc-400'}>
                Source:{' '}
                <strong className={isWhite ? 'text-[#0A0A0B] font-medium' : 'text-zinc-100 font-medium'}>
                  {hostLabel}
                </strong>
                {metaLabel ? ` · ${metaLabel}` : ''}
              </span>
            </div>
          </div>
        </div>

        {/* Full-width high-contrast action button */}
        <CardLinkAction button={activeButton} preview={preview} className={solidContrastButtonClass}>
          <span className="truncate">{activeLabel}</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </CardLinkAction>
      </article>
    );
  }

  // DESIGN 3 (`toggle` ID): Segmented Dark Switch Card (Top-Right reference card)
  if (design === 'toggle') {
    const activeLabel = activeButton.label.trim() || `Open Link ${activeIdx + 1}`;
    const hostLabel = getHostnameLabel(activeButton.url);
    return (
      <article
        className={`w-full rounded-[14px] p-5 flex flex-col justify-between gap-5 border ${
          isWhite
            ? 'bg-[linear-gradient(180deg,#F4F4F5_0%,#FFFFFF_58%)] border-[#E4E4E7] text-[#0A0A0B] shadow-[0_12px_32px_-20px_rgba(15,23,42,0.22)]'
            : 'bg-[linear-gradient(180deg,#27272A_0%,#0A0A0B_62%)] border-white/[0.14] text-white shadow-[0_18px_44px_-20px_rgba(0,0,0,0.9)]'
        }`}
      >
        <div className="space-y-4">
          {/* Top segmented tab bar matching Yearly / Monthly */}
          <div
            className={`inline-flex max-w-full overflow-x-auto no-scrollbar items-center p-0.5 rounded-[8px] border ${
              isWhite
                ? 'bg-white border-[#D4D4D8]'
                : 'bg-[#18181B] border-white/[0.14]'
            }`}
          >
            {safeButtons.map((btn, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={btn.id || idx}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-3 py-1.5 rounded-[6px] text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? isWhite
                        ? 'bg-[#0A0A0B] text-white'
                        : 'bg-[#3F3F46] text-white'
                      : isWhite
                        ? 'text-[#71717A] hover:text-[#0A0A0B]'
                        : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {btn.label.trim() || `Link ${idx + 1}`}
                </button>
              );
            })}
          </div>

          {/* Big typographic display line echoing "$12 $4 /month*" */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-baseline gap-2.5">
              {safeButtons.length > 1 && (
                <span
                  className={`font-display text-[22px] sm:text-[26px] font-medium tracking-[-0.03em] line-through ${
                    isWhite ? 'text-zinc-400' : 'text-zinc-500'
                  }`}
                >
                  0{safeButtons.length}
                </span>
              )}
              <span
                className={`font-display text-[28px] sm:text-[32px] font-semibold tracking-[-0.035em] leading-none ${
                  isWhite ? 'text-[#0A0A0B]' : 'text-white'
                }`}
              >
                0{activeIdx + 1}
              </span>
              <span
                className={`text-[12.5px] font-medium ${
                  isWhite ? 'text-[#52525B]' : 'text-zinc-400'
                }`}
              >
                / {safeButtons.length === 1 ? 'link*' : `${safeButtons.length} links*`}
              </span>
            </div>

            <h3
              className={`font-display text-[17px] font-semibold leading-snug tracking-[-0.015em] break-words pt-0.5 ${
                isWhite ? 'text-[#0A0A0B]' : 'text-white'
              }`}
            >
              {safeTitle}
            </h3>
          </div>
        </div>

        <div className="space-y-3">
          <CardLinkAction
            button={activeButton}
            preview={preview}
            className={solidContrastButtonClass}
          >
            <span className="truncate">{activeLabel}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </CardLinkAction>

          <p
            className={`text-[11px] leading-[1.45] break-words ${
              isWhite ? 'text-[#71717A]' : 'text-zinc-400'
            }`}
          >
            *{' '}
            {activeButton.note.trim() ||
              safeDesc ||
              `Opens externally on ${hostLabel}.`}
            {metaLabel ? ` · ${metaLabel}` : ''}
          </p>
        </div>
      </article>
    );
  }

  // DESIGN 4 (`split` ID): Starburst Checklist Card (Bottom-Right reference card)
  return (
    <article className={`w-full rounded-[14px] p-5 flex flex-col justify-between gap-4 ${shellClass}`}>
      <div className="space-y-3.5">
        {/* Top row: Metallic starburst icon + sharp corner pill */}
        <div className="flex items-start justify-between gap-3">
          <ChromeStarburstIcon isWhite={isWhite} />
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-[5px] text-[9.5px] font-bold uppercase tracking-[0.06em] leading-none shrink-0 ${badgeClass}`}
          >
            {metaLabel || 'MOST POPULAR'}
          </span>
        </div>

        <div className="space-y-1">
          <h3
            className={`font-display text-[22px] font-semibold tracking-[-0.025em] leading-[1.18] break-words ${
              isWhite ? 'text-[#0A0A0B]' : 'text-white'
            }`}
          >
            {safeTitle}
          </h3>
          {safeDesc && (
            <p
              className={`text-[12.5px] leading-relaxed break-words ${
                isWhite ? 'text-[#71717A]' : 'text-zinc-400'
              }`}
            >
              {safeDesc}
            </p>
          )}
        </div>

        {/* Big metric readout echoing "$4 /month" */}
        <div className="flex items-baseline gap-1.5 pt-0.5">
          <span
            className={`font-display text-[32px] font-semibold tracking-[-0.04em] leading-none tabular-nums ${
              isWhite ? 'text-[#0A0A0B]' : 'text-white'
            }`}
          >
            {safeButtons.length}
          </span>
          <span
            className={`text-[13px] font-medium ${
              isWhite ? 'text-[#A1A1AA]' : 'text-zinc-500'
            }`}
          >
            /{safeButtons.length === 1 ? 'resource link' : 'resource links'}
          </span>
        </div>

        {/* Hairline divider + `+` checklist rows */}
        <div
          className={`pt-3.5 border-t space-y-2.5 ${
            isWhite ? 'border-[#E4E4E7]' : 'border-white/[0.1]'
          }`}
        >
          {safeButtons.map((btn, idx) => (
            <div key={btn.id || idx} className="flex items-start gap-2.5 text-[12.5px]">
              <Plus
                className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                  isWhite ? 'text-[#0A0A0B]' : 'text-white'
                }`}
                strokeWidth={2.2}
                aria-hidden="true"
              />
              <div className="min-w-0 leading-snug">
                <p className={`font-medium break-words ${isWhite ? 'text-[#0A0A0B]' : 'text-white'}`}>
                  {btn.label.trim() || `Link ${idx + 1}`}
                </p>
                {btn.note.trim() && (
                  <p className={`text-[11px] mt-0.5 break-words ${isWhite ? 'text-[#71717A]' : 'text-zinc-400'}`}>
                    {btn.note.trim()}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Lavender-pink primary button + optional secondary buttons + tiny footnote */}
      <div className="space-y-2 pt-1">
        {safeButtons.map((btn, idx) => (
          <CardLinkAction
            key={btn.id || idx}
            button={btn}
            preview={preview}
            className={idx === 0 ? pinkButtonClass : secondaryRowBtnClass}
          >
            <span className="truncate">{btn.label.trim() || `Open Link ${idx + 1}`}</span>
            {idx === 0 ? (
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </CardLinkAction>
        ))}

        <p
          className={`text-[10.5px] text-center pt-1 ${
            isWhite ? 'text-[#71717A]' : 'text-zinc-500'
          }`}
        >
          Shared via II Resource Board · External HTTPS links.
        </p>
      </div>
    </article>
  );
}
