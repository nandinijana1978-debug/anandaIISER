import { useEffect, useState } from 'react';
import { ArrowRight, Calculator } from 'lucide-react';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import { loadActiveNotices, type NoticeRecord } from '../services/sparkAdmin';
import { THEME_CLASSES } from '../theme/cardTheme';
import { Reveal } from './Reveal';
import { useNsicgpConfig } from './NsicgpConfigProvider';

interface ProductsSectionProps {
  onNavigatePage: (page: PageId) => void;
}

interface ProductShowcaseItem {
  id: string;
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

export function ProductsSection({ onNavigatePage }: ProductsSectionProps) {
  const { priceLabel } = useNsicgpConfig();
  const [notices, setNotices] = useState<NoticeRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const active = await loadActiveNotices();
        if (!cancelled) {
          setNotices(active);
        }
      } catch {
        // Keep fallback ribbon notice silently if Firestore is temporarily unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const baseTitles =
    notices.length > 0
      ? notices
          .map((n) => ({ id: n.id, text: n.title.trim() }))
          .filter((item) => item.text.length > 0)
      : [
          {
            id: 'notice-board-default',
            text: 'Notice Board · Latest IISER, IAT & NEST announcements',
          },
        ];

  const repeatPerTrack = Math.max(1, Math.ceil(8 / baseTitles.length));
  const singleTrackItems = Array.from({ length: repeatPerTrack }, (_, cycleIdx) =>
    baseTitles.map((item) => ({
      key: `${cycleIdx}-${item.id}`,
      text: item.text,
    }))
  ).flat();

  const trackSpeedClass =
    singleTrackItems.length > 14
      ? 'notice-ribbon-track--long'
      : singleTrackItems.length > 9
        ? 'notice-ribbon-track--medium'
        : '';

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
  ];

  return (
    <>
      <div
        aria-label="Latest Notice Board Updates"
        className="notice-ribbon-marquee w-full h-[38px] sm:h-[42px] bg-[#FFFFFF] text-[#000000] rounded-none overflow-hidden border-y border-black select-none"
      >
        <div className={`notice-ribbon-track h-full ${trackSpeedClass}`}>
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              aria-hidden={dupIndex === 1}
              className="flex h-full shrink-0 items-stretch"
            >
              {singleTrackItems.map((item) => (
                <button
                  key={`${dupIndex}-${item.key}`}
                  type="button"
                  tabIndex={dupIndex === 1 ? -1 : 0}
                  onClick={() => onNavigatePage('notice-board')}
                  className="flex-none shrink-0 min-w-[240px] sm:min-w-[280px] h-full px-5 rounded-none border-r border-black bg-[#FFFFFF] text-[#000000] hover:bg-zinc-100 inline-flex items-center justify-center whitespace-nowrap font-sans text-xs sm:text-[13px] font-semibold tracking-tight cursor-pointer transition-colors"
                >
                  {item.text}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section
        id="products"
        className="py-14 sm:py-18 bg-[#09090B] border-b border-white/[0.06]"
      >
      <div className={THEME_CLASSES.container}>
        {/* Highlighted Section: Plan your 2027 admission (Dark Theme) */}
        <div className="mb-10 sm:mb-12">
          <div className="rounded-[26px] p-5 sm:p-7 bg-[#111216] border border-white/[0.1] shadow-[0_22px_50px_-24px_rgba(0,0,0,0.8)]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6">
              <div className="space-y-1.5 max-w-2xl">
                <span className="font-sans text-[13px] sm:text-[14px] font-semibold tracking-[-0.01em] text-zinc-400 block">
                  Plan your 2027 admission
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-[-0.03em] flex items-center gap-2.5 flex-wrap">
                  <span>Know your target marks</span>
                  <span
                    aria-hidden="true"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-[10px] bg-white/[0.08] border border-white/[0.16] rotate-6 shrink-0"
                  >
                    <Calculator className="w-4 h-4 text-yellow-400" strokeWidth={2.2} />
                  </span>
                </h3>
                <p className="text-sm sm:text-[15px] font-medium text-zinc-400 leading-relaxed">
                  Pick any IISER programme and your category to see the target marks, or enter your test marks to estimate your standing across all 13 programmes.
                </p>
              </div>

              <div className="shrink-0 pt-4 border-t border-white/[0.08] md:pt-0 md:border-t-0">
                <button
                  type="button"
                  onClick={() => onNavigatePage('rank-predictor')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[46px] rounded-2xl bg-[#1C1E26] hover:bg-[#252834] border border-white/[0.16] hover:border-white/[0.3] text-white font-display text-sm font-bold tracking-tight shadow-[0_12px_26px_-12px_rgba(0,0,0,0.85)] transition-all cursor-pointer group/btn"
                >
                  <Calculator className="w-4 h-4 text-blue-400" aria-hidden="true" />
                  <span>Open Rank Predictor</span>
                  <ArrowRight className="w-4 h-4 text-zinc-300 group-hover/btn:text-white group-hover/btn:translate-x-0.5 transition-all" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {items.map((item, idx) => (
            <Reveal key={item.id} delay={idx * 60} variant="scale" className="h-full">
              <button
                type="button"
                onClick={() => onNavigatePage(item.page)}
                className="group w-full h-full p-3 flex flex-col text-left cursor-pointer rounded-[8px] bg-gradient-to-b from-[#23252C] via-[#121318] to-[#050507] hover:from-[#2B2E38] hover:via-[#16181F] hover:to-[#07070A] border border-zinc-600/45 hover:border-zinc-500/70 shadow-[0_20px_42px_-16px_rgba(0,0,0,0.9)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                <div className="relative w-full aspect-[16/9] rounded-[7px] overflow-hidden bg-[#101116] border border-zinc-700/40 shrink-0">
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

                <div className="pt-3.5 px-0.5 flex flex-col flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-[16px] font-bold text-white tracking-tight leading-snug">
                      {item.title}
                    </h3>
                    <span className="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-[7px] bg-white/[0.08] border border-zinc-600/45 text-[11px] font-semibold text-zinc-100">
                      {item.priceTag}
                    </span>
                  </div>

                  <p className="mt-1 text-[11.5px] font-medium text-zinc-400 leading-tight">
                    {item.subline}
                  </p>

                  <p className="mt-2.5 text-[12.5px] text-zinc-300/90 leading-relaxed flex-1">
                    {item.subtitle}
                  </p>

                  <div className="mt-4 pt-1">
                    <span className="w-full py-2.5 px-4 rounded-[7px] bg-white text-black group-hover:bg-zinc-200 font-display text-[13px] font-bold tracking-tight flex items-center justify-center transition-colors">
                      {item.ctaLabel}
                    </span>
                  </div>
                </div>
              </button>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
    </>
  );
}
