/**
 * Obsidian Dark Editorial Theme Tokens — Anand IISERwallah
 * ---------------------------------------------------------
 * Preserves the carbon/obsidian surfaces, frosted glass, and typography
 * while introducing emerald bold emphasis for positive channel metrics
 * and restrained YouTube red strictly for brand marks and watch CTAs.
 */

export const THEME_CLASSES = {
  pageBg: 'bg-[#09090B]',
  heroSectionBg: 'bg-obsidian-grid',
  sectionBg: 'bg-[#09090B]',
  elevatedSurface: 'bg-[#111114]',
  cardBorder: 'border border-white/[0.08]',
  cardHover: 'obsidian-card-interactive',
  container: 'w-full max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10',
  positiveStat: 'text-white font-bold tabular-nums',
  positiveStatStrong: 'font-display font-bold text-white tabular-nums',
  heroSilverButton: 'btn-hero-silver',
  studioHalftoneSilverButton: 'btn-studio-halftone-silver',
  obsidianHalftoneSilverButton: 'btn-obsidian-halftone-silver',
  noticeHalftoneSilverButton: 'btn-notice-halftone-silver',
  studioHalftoneSilverLabel: 'btn-studio-halftone-silver-label',
  instituteSubtleCard: 'inst-card-obsidian-subtle',
  instituteMutedSilverButton: 'inst-btn-silver-muted',
};

export function getPillarGradient(pillar: 'admissions' | 'campus' | 'datascience'): string {
  switch (pillar) {
    case 'admissions':
      return 'bg-gradient-to-br from-[#231418] via-[#151218] to-[#0D0D12]';
    case 'campus':
      return 'bg-gradient-to-br from-[#191B20] via-[#131418] to-[#0B0C0F]';
    case 'datascience':
      return 'bg-gradient-to-br from-[#141A2C] via-[#101420] to-[#0C0E14]';
  }
}

export function getPillarAccentText(pillar: 'admissions' | 'campus' | 'datascience'): string {
  switch (pillar) {
    case 'admissions':
      return 'text-rose-300';
    case 'campus':
      return 'text-zinc-300';
    case 'datascience':
      return 'text-blue-300';
  }
}
