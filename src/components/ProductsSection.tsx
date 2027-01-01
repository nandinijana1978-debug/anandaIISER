import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import {
  DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
  type HomeToolsCardKey,
  type HomeToolsShowcaseThemesMap,
} from '../services/heroButtonsTheme';

interface ProductsSectionProps {
  onNavigatePage: (page: PageId) => void;
  toolsShowcaseThemes?: HomeToolsShowcaseThemesMap;
}

interface ProductShowcaseItem {
  id: HomeToolsCardKey;
  page: PageId;
  title: string;
  subtitle: string;
  priceTag: string;
  subline: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
  imageFit: 'contain' | 'cover';
  imagePosition: 'center' | 'top';
}

export function ProductsSection({
  onNavigatePage,
  toolsShowcaseThemes = DEFAULT_HOME_TOOLS_SHOWCASE_THEMES,
}: ProductsSectionProps) {
  const { priceLabel } = useNsicgpConfig();

  const items: ProductShowcaseItem[] = [
    {
      id: 'nsicgp',
      page: 'counselling',
      title: 'Counselling & NSICGP Guide',
      subtitle:
        `Free IAT & NEST checklists included, plus NSICGP — Season 2 advance booking is open at ${priceLabel}. Counselling begins 7 June 2027.`,
      priceTag: `Free · ${priceLabel}`,
      subline: 'Opens 7 June 2027 · Checklists & Preference PDF',
      ctaLabel: 'Open Counselling',
      imageSrc: '/assets/aistudio/c97dcd2a-1cf6-4cdd-a9fe-9020127c7306_4ca42d8b.png',
      imageAlt: 'NSICGP Counselling Guide banner',
      imageFit: 'contain',
      imagePosition: 'center',
    },
    {
      id: 'subscription',
      page: 'subscription',
      title: 'Free vs. Paid Guide',
      subtitle:
        'See clearly what is 100% free across IATX Edge™ vs. what is inside the paid NSICGP counselling guide.',
      priceTag: 'Compare',
      subline: 'Clear Plan Breakdown · Free vs. NSICGP',
      ctaLabel: 'Compare Offerings',
      imageSrc: '/assets/aistudio/0287457e-dfb3-4837-8767-0ec8f1cd2831_226fca6f.png',
      imageAlt: 'Free vs. Paid Guide banner',
      imageFit: 'contain',
      imagePosition: 'center',
    },
    {
      id: 'institutes',
      page: 'institutes',
      title: 'Institutes Directory',
      subtitle:
        'Free campus explorer — all 7 IISERs, IISc Bangalore, CMI, IACS Kolkata, IIT Madras & IIT Guwahati.',
      priceTag: '100% Free',
      subline: '12 Campuses · Cutoffs, Fees & Programs',
      ctaLabel: 'Browse Institutes',
      imageSrc: '/assets/aistudio/image_428480ec.png',
      imageAlt: 'Map pin locating eligible institutes across India',
      imageFit: 'cover',
      imagePosition: 'center',
    },
    {
      id: 'college-space',
      page: 'college-space',
      title: 'College Space',
      subtitle:
        '100% free for all 10 degrees — curated practice sites, roadmaps, lab tools, job boards & CGPA calculator.',
      priceTag: '100% Free',
      subline: '10 Degrees · Roadmaps, Tools & CGPA',
      ctaLabel: 'Open Free Hub',
      imageSrc: '/assets/aistudio/image_26c51a2e.png',
      imageAlt: 'Student studying notes with books and an idea lightbulb',
      imageFit: 'cover',
      imagePosition: 'top',
    },
    {
      id: 'rank-predictor',
      page: 'rank-predictor',
      title: 'IAT Rank Predictor',
      subtitle:
        'Pick any IISER programme and your category to check 2027 target marks, or enter marks to estimate your rank across 13 programmes.',
      priceTag: '100% Free',
      subline: '2027 Target Marks & Rank Estimate',
      ctaLabel: 'Open Rank Predictor',
      imageSrc: '/assets/aistudio/image_7f5294be.png',
      imageAlt: 'Golden star award badge representing IAT target marks and rank predictor',
      imageFit: 'cover',
      imagePosition: 'center',
    },
  ];

  return (
    <section
      id="products"
      className="py-12 sm:py-16 bg-[#09090B] fixed-bg-transparent-target border-b border-white/[0.06]"
    >
      <div className={THEME_CLASSES.container}>
        <Reveal variant="editorial">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 sm:mb-10">
            <div className="space-y-1.5 max-w-2xl">
              <h2 className="font-display text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] text-white">
                Explore {BRAND_INFO.platformName}
                {BRAND_INFO.trademark} Tools &amp; Programs
              </h2>
              <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed">
                Everything built on{' '}
                <span className="text-zinc-200 font-medium">
                  {BRAND_INFO.platformName}
                  {BRAND_INFO.trademark}
                </span>{' '}
                to guide students from IAT/NEST exam counselling to college graduation — by{' '}
                {BRAND_INFO.byline.replace(/^by\s+/i, '')}.
              </p>
            </div>

            {/* Desktop only illustration sticker on the right side of section headline */}
            <div className="hidden md:block shrink-0 self-end -mb-2">
              <img
                src="/assets/aistudio/Virtual_Classroom_Growth_Sticker__1__0801579f.png"
                alt="Virtual classroom growth and mentoring"
                className="w-48 lg:w-56 h-auto object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.5)]"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 items-stretch">
          {items.map((item, idx) => {
            const isShimmer =
              toolsShowcaseThemes?.[item.id] === 'obsidian-blue-shimmer';
            const cardButton = (
              <button
                type="button"
                onClick={() => onNavigatePage(item.page)}
                style={
                  isShimmer
                    ? {
                        background:
                          'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
                        borderRadius: '8px',
                      }
                    : undefined
                }
                className={`group w-full h-full p-2.5 sm:p-3 flex flex-row sm:flex-col items-stretch gap-2.5 min-[400px]:gap-3 sm:gap-0 text-left cursor-pointer rounded-[8px] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${
                  isShimmer
                    ? 'relative z-10 overflow-hidden hover:brightness-[1.07]'
                    : 'bg-gradient-to-b from-[#23252C] via-[#121318] to-[#050507] hover:from-[#2B2E38] hover:via-[#16181F] hover:to-[#07070A] border border-zinc-600/45 hover:border-zinc-500/70 shadow-[0_20px_42px_-16px_rgba(0,0,0,0.9)] hover:-translate-y-1'
                }`}
              >
                {isShimmer && (
                  <span aria-hidden="true" className="bento-decider-sheen z-0" />
                )}
                <div className="relative z-10 w-[104px] min-[400px]:w-[112px] sm:w-full self-stretch sm:self-auto min-h-[104px] sm:min-h-0 sm:aspect-[16/9] rounded-[7px] overflow-hidden bg-[#101116] border border-zinc-700/40 shrink-0">
                  <img
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    loading="lazy"
                    decoding="async"
                    className={`w-full h-full ${
                      item.imageFit === 'contain' ? 'object-contain' : 'object-cover'
                    } ${
                      item.imagePosition === 'top' ? 'object-top' : 'object-center'
                    } transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]`}
                  />
                </div>

                <div className="relative z-10 pt-0.5 sm:pt-3.5 px-0.5 flex flex-col flex-1 min-w-0 justify-between sm:justify-start">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-1.5">
                      <h3 className="font-display text-[13.5px] min-[400px]:text-[14.5px] sm:text-[15px] xl:text-[16px] font-bold text-white tracking-tight leading-snug line-clamp-2 sm:line-clamp-none">
                        {item.title}
                      </h3>
                      <span className="shrink-0 whitespace-nowrap px-1.5 xl:px-2 py-0.5 rounded-[7px] bg-white/[0.08] border border-zinc-600/45 text-[10px] sm:text-[10.5px] xl:text-[11px] font-semibold text-zinc-100">
                        {item.priceTag}
                      </span>
                    </div>

                    <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-[11.5px] font-medium text-zinc-400 leading-tight line-clamp-1 sm:line-clamp-none">
                      {item.subline}
                    </p>

                    <p className="mt-1.5 sm:mt-2.5 text-[11.5px] sm:text-[12px] xl:text-[12.5px] text-zinc-300/90 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none sm:flex-1">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="mt-2.5 sm:mt-4 sm:pt-1">
                    <span className="w-full py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-[7px] bg-white text-black group-hover:bg-zinc-200 font-display text-[12px] sm:text-[12.5px] xl:text-[13px] font-bold tracking-tight flex items-center justify-center transition-colors">
                      {item.ctaLabel}
                    </span>
                  </div>
                </div>
              </button>
            );

            return (
              <Reveal key={item.id} delay={idx * 60} variant="scale" className="h-full">
                {isShimmer ? (
                  <div className="bento-decider-shell h-full" style={{ borderRadius: '9px' }}>
                    {cardButton}
                  </div>
                ) : (
                  cardButton
                )}
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
