import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Bookmark,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
  Flame,
  GraduationCap,
  IndianRupee,
  Layers,
  Lock,
  Mail,
  Maximize2,
  PhoneCall,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { CHANNEL, publicAsset } from '../data/channelData';
import {
  BRAND_INFO,
  COUNSELLING_RESOURCES,
  CounsellingIconKey,
  CounsellingResource,
  EXAM_UPDATE_TABS,
  PageId,
} from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import {
  AnimatedPriceCounter,
  DeliverableShape,
  DeliverableShapeId,
  NsicgpStatsArtCard,
  PriceArtCard,
} from './CounsellingArtwork';
import { NsicgpTermsAccordion } from './NsicgpTermsAccordion';
import { useNsicgpConfig } from './NsicgpConfigProvider';
import { YouTubeLogo } from './YouTubeIcons';
import {
  DEFAULT_HERO_WIDE_CARDS_SETTINGS,
  getHeroWideCardSurfaceThemeMeta,
} from '../services/heroButtonsTheme';
import {
  type PeakCounsellingConfig,
  DEFAULT_PEAK_COUNSELLING_CONFIG,
  loadPeakCounsellingConfig,
  isPeakViewActive,
  isAnnouncementBarActive,
  resolveNestEoiStatus,
  resolvePlaceholders,
} from '../services/peakCounselling';
import { PeakEnrollModal } from './PeakEnrollModal';
import { requestCollegeDeciderSection } from '../features/collegeDecider/ExtraFeaturePanels';

interface CounsellingHelpPageProps {
  onNavigatePage: (page: PageId) => void;
}

function ResourceIcon({ icon }: { icon: CounsellingIconKey }) {
  const cls = 'w-5 h-5';
  switch (icon) {
    case 'assignment':
      return <ClipboardList className={cls} aria-hidden="true" />;
    case 'support':
      return <PhoneCall className={cls} aria-hidden="true" />;
    case 'description':
      return <FileText className={cls} aria-hidden="true" />;
    case 'lock':
      return <Lock className={cls} aria-hidden="true" />;
    case 'target':
      return <Target className={cls} aria-hidden="true" />;
    case 'school':
      return <GraduationCap className={cls} aria-hidden="true" />;
    case 'check':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'event':
      return <Calendar className={cls} aria-hidden="true" />;
    case 'fee':
      return <IndianRupee className={cls} aria-hidden="true" />;
  }
}

interface ProofDocument {
  id: string;
  label: string;
  title: string;
  caption: string;
  imageUrl: string;
  alt: string;
}

const NSICGP_PROOFS: ProofDocument[] = [
  {
    id: 'main-guide',
    label: 'Doc 01 · NSICGP MAIN',
    title: 'Personalized Preference Order & Guide',
    caption:
      'Redacted sample tailored to IAT marks (101), category, home state, regional preference, and 1st/2nd/3rd subject priorities across BS-MS, CDS, B.Tech & BS Economics.',
    imageUrl: publicAsset('assets/aistudio/image_b4c4dd88.png'),
    alt: 'Sample NSICGP Doc MAIN personal preference order and counselling guide with student name redacted',
  },
  {
    id: 'guide-1',
    label: 'Doc 02 · NSICGP GUIDE1',
    title: 'Pre-Registration Document Checklist',
    caption:
      'Before-window checklist covering photo/signature scans, Class 10 & 12 marksheets, passing certificates, IAT admit card, rank card, and birth certificate notes.',
    imageUrl: publicAsset('assets/aistudio/image_4ddf065e.png'),
    alt: 'NSICGP Doc GUIDE1 IISER counselling registration document checklist',
  },
  {
    id: 'survey-data',
    label: '37 Cohort Responses',
    title: 'Student Career Goals Breakdown',
    caption:
      'Intake survey from guided aspirants: Research (83.8%), Higher Studies Abroad (43.2%), Academia (35.1%), Data Science / AI (29.7%), Industry Jobs (27%), and Undecided (16.2%).',
    imageUrl: publicAsset('assets/aistudio/image_ac004aac.png'),
    alt: 'Bar chart of 37 student responses showing career goals across research, higher studies abroad, academia, data science, and industry',
  },
];

interface DeliverablePass {
  id: string;
  number: string;
  shape: DeliverableShapeId;
  title: string;
  subtitle: string;
  detail: string;
}

const DELIVERABLE_PASSES: DeliverablePass[] = [
  {
    id: 'group-access',
    number: '001',
    shape: 'groups',
    title: 'Telegram & Discord',
    subtitle: 'Separate Group Access',
    detail:
      'Dedicated Telegram and Discord groups shared with enrolled students when a cohort opens.',
  },
  {
    id: 'choice-pdf',
    number: '002',
    shape: 'choice-pdf',
    title: 'Choice Filling PDF',
    subtitle: 'Preference Order Sheet',
    detail:
      'Structured choice filling PDF designed to help you organize preferences across BS-MS & BS tracks.',
  },
  {
    id: 'iiser-guides',
    number: '003',
    shape: 'iiser-guides',
    title: 'Counselling & IISER Guides',
    subtitle: 'Resources & Materials',
    detail:
      'Counselling resources and IISER guidance materials covering registration, rounds, and documents.',
  },
  {
    id: 'career-ml',
    number: '004',
    shape: 'career-ml',
    title: 'Career + Free ML Group',
    subtitle: 'Post-IISER Resources',
    detail:
      'Post-IISER career guidance resources along with free access to the Machine Learning community group.',
  },
];

const STARTER_PACKAGE_BULLETS = [
  'Telegram & Discord Separate group access',
  'Counselling resources',
  'Choice filling PDF',
  'IISER guidance materials',
  'Post-IISER career guidance resources + Free ML Group Access',
];

const HOT_CARD_IDS = new Set(['paid-support', 'nest-counselling']);

const CARD_META_MAP: Record<
  string,
  {
    kicker: string;
    meta: string;
    chips: [string, string];
    highlight: string;
    highlightSub: string;
    ctaLabel: string;
    saveLabel: string;
  }
> = {
  'iat-process': {
    kicker: 'IAT Guide',
    meta: 'Active Process',
    chips: ['Step-by-step', 'Free Checklist'],
    highlight: 'Free',
    highlightSub: 'Complete checklist',
    ctaLabel: 'Open Guide',
    saveLabel: 'Guide',
  },
  'paid-support': {
    kicker: 'Paid Guide · Open',
    meta: 'Season 2 · 2027',
    chips: ['Choice Filling PDF', 'Telegram & Discord'],
    highlight: '₹139',
    highlightSub: 'Advance booking open · Begins 7 June 2027',
    ctaLabel: 'Free vs. Paid',
    saveLabel: 'Paid Guide',
  },
  'iat-documents': {
    kicker: 'Documentation',
    meta: 'Format Ready',
    chips: ['Certificates', 'Verification'],
    highlight: 'Free',
    highlightSub: 'Required formats',
    ctaLabel: 'Open Guide',
    saveLabel: 'Free',
  },
  'decision-form': {
    kicker: 'Seat Options',
    meta: 'Round Strategy',
    chips: ['Freeze / Float', 'Round Tips'],
    highlight: 'Free',
    highlightSub: 'Decision walkthrough',
    ctaLabel: 'Open Guide',
    saveLabel: 'Free',
  },
  'nest-eoi': {
    kicker: 'NEST Track',
    meta: 'Registration',
    chips: ['NISER', 'UM-DAE CEBS'],
    highlight: 'Free',
    highlightSub: 'EOI checklist',
    ctaLabel: 'Open Guide',
    saveLabel: 'Free',
  },
  'nest-counselling': {
    kicker: 'NEST Track',
    meta: 'Post-NEST',
    chips: ['NISER & CEBS', 'Merit Rounds'],
    highlight: 'Free Guide',
    highlightSub: 'Admission roadmap',
    ctaLabel: 'Open Guide',
    saveLabel: 'Popular',
  },
  eligibility: {
    kicker: 'Requirements',
    meta: 'IAT & NEST',
    chips: ['Academic', 'Stream Rules'],
    highlight: 'Free',
    highlightSub: 'Eligibility criteria',
    ctaLabel: 'Open Guide',
    saveLabel: 'Free',
  },
  'important-dates': {
    kicker: 'Official Portal',
    meta: 'Live Schedule',
    chips: ['Deadlines', 'Exam Dates'],
    highlight: 'Free Portal',
    highlightSub: 'iiseradmission.in',
    ctaLabel: 'Visit Portal',
    saveLabel: 'Official',
  },
  'fee-scholarships': {
    kicker: 'Financial Aid',
    meta: 'Fee Waivers',
    chips: ['Scholarships', 'Loans'],
    highlight: 'Free',
    highlightSub: 'Tuition & aid info',
    ctaLabel: 'Open Guide',
    saveLabel: 'Free',
  },
};

export function CounsellingHelpPage({ onNavigatePage }: CounsellingHelpPageProps) {
  const [selectedGuide, setSelectedGuide] = useState<CounsellingResource | null>(null);
  const [selectedProof, setSelectedProof] = useState<ProofDocument | null>(null);
  const [season2ModalOpen, setSeason2ModalOpen] = useState(false);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [portraitError, setPortraitError] = useState(false);
  const [mentorImgError, setMentorImgError] = useState(false);
  const [deciderStickerError, setDeciderStickerError] = useState(false);
  const [roadmapStickerError, setRoadmapStickerError] = useState(false);
  const [rankStickerError, setRankStickerError] = useState(false);
  const [doxStickerError, setDoxStickerError] = useState(false);
  const [careerStickerError, setCareerStickerError] = useState(false);
  const [showAllMobileGuides, setShowAllMobileGuides] = useState(false);
  const [programDetailsOpen, setProgramDetailsOpen] = useState(false);
  const [peakConfig, setPeakConfig] = useState<PeakCounsellingConfig>(DEFAULT_PEAK_COUNSELLING_CONFIG);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [importantDatesModalOpen, setImportantDatesModalOpen] = useState(false);
  const { config: nsicgpConfig, priceLabel } = useNsicgpConfig();

  const bentoSurface = getHeroWideCardSurfaceThemeMeta('obsidian-bento');
  const bentoCardStyle = {
    ...bentoSurface.style,
    backdropFilter: 'blur(14px)',
    WebkitBackdropFilter: 'blur(14px)',
    borderColor: 'rgba(255, 255, 255, 0.11)',
    borderRadius: `${DEFAULT_HERO_WIDE_CARDS_SETTINGS.borderRadiusPx}px`,
    minHeight: `${Math.max(DEFAULT_HERO_WIDE_CARDS_SETTINGS.cardHeightPx, 138)}px`,
  };

  const isPeak = isPeakViewActive(peakConfig);
  const showAnnouncement = isAnnouncementBarActive(peakConfig);

  useEffect(() => {
    loadPeakCounsellingConfig()
      .then((cfg) => {
        setPeakConfig(cfg);
        if (isPeakViewActive(cfg)) {
          setProgramDetailsOpen(cfg.programDropdown?.defaultOpen ?? false);
        }
      })
      .catch(() => {});
  }, []);

  const activeTab = EXAM_UPDATE_TABS[activeTabIndex];

  const handleRouteSubscription = () => {
    if (isPeak || peakConfig.enrollPopup.enabledInDefault) {
      setEnrollModalOpen(true);
    } else {
      onNavigatePage('subscription');
    }
  };

  useEffect(() => {
    if (!selectedGuide && !selectedProof && !season2ModalOpen && !enrollModalOpen && !importantDatesModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedGuide(null);
        setSelectedProof(null);
        setSeason2ModalOpen(false);
        setEnrollModalOpen(false);
        setImportantDatesModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedGuide, selectedProof, season2ModalOpen, enrollModalOpen, importantDatesModalOpen]);

  const handleCardClick = (resource: CounsellingResource) => {
    if (isPeak || peakConfig.enrollPopup.enabledInDefault) {
      if (resource.actionType === 'subscription' || resource.id === 'paid-support') {
        setEnrollModalOpen(true);
        return;
      }
    }
    if (resource.actionType === 'subscription') {
      handleRouteSubscription();
      return;
    }
    if (resource.id === 'important-dates' && isPeak && peakConfig.cardsPriority.importantDates?.rounds?.length) {
      setImportantDatesModalOpen(true);
      return;
    }
    if (resource.actionType === 'modal') {
      setSelectedGuide(resource);
    }
  };

  const handlePrevTab = () => {
    setActiveTabIndex((prev) => (prev - 1 + EXAM_UPDATE_TABS.length) % EXAM_UPDATE_TABS.length);
  };

  const handleNextTab = () => {
    setActiveTabIndex((prev) => (prev + 1) % EXAM_UPDATE_TABS.length);
  };

  return (
    <div className="min-h-screen bg-obsidian-grid">
      {/* Optional Urgent Announcement Bar in Peak Mode */}
      {showAnnouncement && (
        <aside
          aria-label="Urgent counselling announcement"
          className={`w-full py-2.5 px-4 text-center text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
            peakConfig.announcementBar.colorScheme === 'amber'
              ? 'bg-amber-500/20 text-amber-200 border-b border-amber-400/30'
              : peakConfig.announcementBar.colorScheme === 'crimson'
                ? 'bg-red-500/20 text-red-200 border-b border-red-400/30'
                : peakConfig.announcementBar.colorScheme === 'blue'
                  ? 'bg-blue-500/20 text-blue-200 border-b border-blue-400/30'
                  : 'bg-emerald-500/20 text-emerald-200 border-b border-emerald-400/30'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>{peakConfig.announcementBar.text}</span>
          {peakConfig.announcementBar.linkUrl && (
            <a
              href={peakConfig.announcementBar.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 ml-1 hover:text-white inline-flex items-center gap-0.5"
            >
              <span>Details</span>
              <ArrowUpRight className="w-3 h-3" />
            </a>
          )}
        </aside>
      )}

      {/* Seamless top zone: 3 Exclusive Feature cards + NSICGP Hero sharing a single continuous background with zero dividing borders */}
      <div className="bg-obsidian-grid relative">
        {/* Major Counselling Tools Row — Theme 5 Frosted-Glass Obsidian Bento Cards (3 Exclusive Features at Top) */}
        <section
          aria-labelledby="exclusive-counselling-features-heading"
          className="relative z-10"
        >
          <div className={`${THEME_CLASSES.container} pt-6 pb-6 sm:pt-8 sm:pb-7 space-y-3.5`}>
          <h2
            id="exclusive-counselling-features-heading"
            className="arctic-top-heading font-display text-lg sm:text-xl font-bold tracking-[-0.02em] text-white"
          >
            EXCLUSIVE Counselling Features
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
            {/* 1. College Decider (Subscriber Only — Premium Shimmer Border + Solid #1a38ff Badge) */}
            <div className="bento-decider-shell h-full">
              <button
                type="button"
                onClick={() => onNavigatePage('college-decider')}
                style={{
                  ...bentoCardStyle,
                  borderWidth: 0,
                  borderStyle: 'none',
                  borderColor: 'transparent',
                  borderRadius: `${DEFAULT_HERO_WIDE_CARDS_SETTINGS.borderRadiusPx}px`,
                }}
                className="group relative z-10 overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:brightness-[1.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <span aria-hidden="true" className="bento-decider-sheen z-0" />

                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
                >
                  <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
                </span>

                <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-[#1a38ff] text-[10.5px] font-mono font-bold uppercase tracking-wider text-white shadow-[0_2px_12px_rgba(26,56,255,0.45)]">
                      Subscriber Only
                    </span>
                  </div>
                  <span className="font-display font-bold tracking-tight block text-[19px] sm:text-[20px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                    College Decider
                  </span>
                  <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-300 line-clamp-2">
                    Mentor-reviewed IISER &amp; IISc choice-filling preference order built from your goals.
                  </span>
                </div>

                {!deciderStickerError && (
                  <img
                    src={publicAsset('assets/aistudio/Counseling_Guidance_Sticker_Illustration__1__9f1fa9bf.png')}
                    alt="One-on-one counselling guidance illustration"
                    referrerPolicy="no-referrer"
                    onError={() => setDeciderStickerError(true)}
                    className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[142px] sm:w-[158px] h-auto -bottom-3 -right-4"
                  />
                )}
              </button>
            </div>

            {/* 2. Free IAT/JEE Roadmap Generator (LIVE + Bigger FREE tag) */}
            <button
              type="button"
              onClick={() => onNavigatePage('roadmap-generator')}
              style={bentoCardStyle}
              className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
              </span>

              <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-20 sm:pr-24">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-emerald-400 text-zinc-950 font-display text-[13px] sm:text-[14px] font-black uppercase tracking-wider leading-none shadow-[0_2px_10px_rgba(52,211,153,0.4)]">
                    FREE
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                    LIVE
                  </span>
                </div>
                <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                  IAT/JEE Roadmap Generator
                </span>
                <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                  Build a personalized study roadmap for IAT &amp; JEE prep at zero cost.
                </span>
              </div>

              {!roadmapStickerError && (
                <img
                  src={publicAsset('assets/aistudio/Neoclassical_University_Hall_Sticker__1__32d368f6.png')}
                  alt="University hall illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setRoadmapStickerError(true)}
                  className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[96px] sm:w-[108px] h-auto -bottom-3 -right-2"
                />
              )}
            </button>

            {/* 3. FREE IAT-27 Rank Predictor */}
            <button
              type="button"
              onClick={() => onNavigatePage('rank-predictor')}
              style={bentoCardStyle}
              className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
              </span>

              <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                    FREE
                  </span>
                </div>
                <span className="font-display font-bold tracking-tight block text-[19px] sm:text-[20px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                  IAT-27 Rank Predictor
                </span>
                <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                  Estimate your IAT 2027 rank &amp; safe IISER campus targets from marks.
                </span>
              </div>

              {!rankStickerError && (
                <img
                  src={publicAsset('assets/aistudio/Rank_Predictor_Achievement_Analytics__1__f35e37d8.png')}
                  alt="Rank predictor leaderboard and upward growth sticker"
                  referrerPolicy="no-referrer"
                  onError={() => setRankStickerError(true)}
                  className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[124px] sm:w-[138px] h-auto -bottom-2.5 right-2.5"
                />
              )}
            </button>

            {/* 4. DOX - Document List for IISER (Row 2, Col 1 — Normal theme + Blue Subscriber Only badge) */}
            <button
              type="button"
              onClick={() => {
                requestCollegeDeciderSection('dox_documents');
                onNavigatePage('college-decider');
              }}
              style={bentoCardStyle}
              className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
              </span>

              <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-[5px] bg-[#1a38ff] text-[10.5px] font-mono font-bold uppercase tracking-wider text-white shadow-[0_2px_12px_rgba(26,56,255,0.45)]">
                    Subscriber Only
                  </span>
                </div>
                <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                  DOX - Document List for IISER
                </span>
                <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                  Complete counselling document verification checklist inside College Decider.
                </span>
              </div>

              {!doxStickerError && (
                <img
                  src={publicAsset('assets/aistudio/image_23aaa89a.png')}
                  alt="IISER Counselling Document Checklist illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setDoxStickerError(true)}
                  className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[136px] sm:w-[152px] h-auto -bottom-2 -right-2"
                />
              )}
            </button>

            {/* 5. Alternate Career Guidance (Row 2, Col 2 — Normal theme + Green FREE badge) */}
            <button
              type="button"
              onClick={() => {
                requestCollegeDeciderSection('alternate_careers');
                onNavigatePage('college-decider');
              }}
              style={bentoCardStyle}
              className="group relative overflow-hidden w-full h-full flex items-center justify-between text-left px-5 sm:px-6 py-4 gap-3 cursor-pointer transition-all duration-200 select-none text-white hover:-translate-y-0.5 hover:brightness-[1.09] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 right-3 z-20 text-white opacity-100 group-hover:translate-x-0.5 transition-transform duration-200"
              >
                <ArrowRight className="w-5 h-5" strokeWidth={2.25} />
              </span>

              <div className="relative z-10 min-w-0 flex-1 space-y-1.5 pr-24 sm:pr-28">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-[5px] bg-emerald-400/15 border border-emerald-400/40 text-[10.5px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                    FREE
                  </span>
                </div>
                <span className="font-display font-bold tracking-tight block text-[18px] sm:text-[19px] leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                  Alternate Career Guidance
                </span>
                <span className="block text-[12px] sm:text-[12.5px] leading-[1.42] text-zinc-400 line-clamp-2">
                  Explore strong science, tech, biotech, and policy degree backups beyond IISER.
                </span>
              </div>

              {!careerStickerError && (
                <img
                  src={publicAsset('assets/aistudio/Career_Paths_Crossroads_Sticker__1__3c50fce0.png')}
                  alt="Student at career paths crossroads illustration"
                  referrerPolicy="no-referrer"
                  onError={() => setCareerStickerError(true)}
                  className="pointer-events-none select-none absolute z-0 object-contain transition-transform duration-300 group-hover:scale-[1.04] w-[132px] sm:w-[148px] h-auto -bottom-2 -right-2"
                />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Hero: Clean Editorial Product Pitch + Pure CSS/SVG ₹139 Price Artwork Card */}
      <section className="relative overflow-hidden">
        {/* Atmospheric emerald gradient exclusively for NSICGP section — radiates from left to right and fades to 0 at top and bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, transparent 0%, black 25%, black 75%, transparent 100%)',
          }}
        >
          {/* Left-origin smooth decelerating gradient: starts at left edge, fades gradually rightward */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `
                radial-gradient(ellipse 65% 85% at 0% 50%, rgba(16, 185, 129, 0.10) 0%, rgba(16, 185, 129, 0.04) 30%, rgba(16, 185, 129, 0.01) 55%, transparent 75%),
                radial-gradient(ellipse 45% 75% at 100% 50%, rgba(16, 185, 129, 0.04) 0%, rgba(16, 185, 129, 0.01) 35%, transparent 60%),
                linear-gradient(to right, rgba(16, 185, 129, 0.06) 0%, rgba(16, 185, 129, 0.015) 25%, transparent 55%)
              `,
            }}
          />
        </div>

        <div className={`relative z-10 ${THEME_CLASSES.container} pt-3 pb-8 sm:pt-4 sm:pb-12 lg:pt-6 lg:pb-14`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-9 items-center lg:items-start">
            {/* Left: Clear Product Explanation & Action Buttons */}
            <div className="lg:col-span-5">
              {/* Mobile-only opening illustration above the main headline */}
              <div className="flex lg:hidden w-full items-center justify-center mb-4">
                <img
                  src={publicAsset('assets/aistudio/Virtual_Classroom_Growth_Sticker__1__0801579f.png')}
                  alt="Virtual classroom growth and mentoring"
                  className="w-full max-w-[320px] sm:max-w-[400px] h-auto object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
                  loading="eager"
                  decoding="async"
                />
              </div>

              <div className="space-y-6">
                <div className="space-y-4">
                  {isPeak ? (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 text-xs font-bold shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>Live Counselling Season Active</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 text-xs font-bold shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>
                        Heavy Discount Live
                        {nsicgpConfig.discountPercent > 0
                          ? ` · ${nsicgpConfig.discountPercent}% OFF`
                          : ' · Advance Booking Open'}
                      </span>
                    </div>
                  )}

                  <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.03em] text-white leading-[1.06] [text-wrap:balance]">
                    {isPeak ? (peakConfig.hero.headline || 'NSICGP Counselling Help Program') : 'NSICGP Counselling Help Program'}
                  </h1>
                  <p className="text-[15.5px] sm:text-[17px] text-zinc-300 leading-relaxed max-w-[54ch]">
                    {isPeak
                      ? resolvePlaceholders(peakConfig.hero.subtitle, nsicgpConfig)
                      : `Free IAT & NEST checklists and official portal shortcuts are open below for everyone. For the separate paid NSICGP Starter Package, Season 2 advance booking is open at ${priceLabel}. Counselling begins 7 June 2027.`}
                  </p>

                  {/* Compact first-view NSICGP perks summary */}
                  <div className="pt-1 space-y-2 max-w-[54ch]">
                    <p className="text-xs font-mono font-semibold uppercase tracking-wider text-zinc-400">
                      Included with NSICGP Subscription
                    </p>
                    <ul className="space-y-1.5 text-[13.5px] sm:text-[14px] text-zinc-200 leading-snug">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          <strong className="font-semibold text-white">Unlimited access to College Decider</strong> for subscribed students
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Preference Order, Freeze &amp; Float Guide Document</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Physical Verification &amp; Counselling Application Document Checklist</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>Alternate Career Options Guide tailored to your interests</span>
                      </li>
                    </ul>
                  </div>
                </div>

                {isPeak ? (
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm text-zinc-400">
                    <span>
                      <strong className="font-display text-2xl font-bold tabular-nums mr-1.5 text-white">
                        <AnimatedPriceCounter
                          duration={1250}
                          sessionKey="nsicgp_hero_price_139"
                        />
                      </strong>
                      {resolvePlaceholders(peakConfig.hero.priceTimingStrip.priceLabelText || '{price} paid guide (one-time)', nsicgpConfig)}
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline text-zinc-700">·</span>
                    <span>{resolvePlaceholders(peakConfig.hero.priceTimingStrip.badge1, nsicgpConfig)}</span>
                    <span aria-hidden="true" className="hidden sm:inline text-zinc-700">·</span>
                    <span>{resolvePlaceholders(peakConfig.hero.priceTimingStrip.badge2, nsicgpConfig)}</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm text-zinc-400">
                    <span>
                      <strong className="font-display text-2xl font-bold tabular-nums mr-1.5">
                        <AnimatedPriceCounter
                          duration={1250}
                          sessionKey="nsicgp_hero_price_139"
                        />
                      </strong>
                      paid guide (one-time)
                    </span>
                    <span aria-hidden="true" className="hidden sm:inline text-zinc-700">·</span>
                    <span>Season 2 advance booking is open at {priceLabel}</span>
                    <span aria-hidden="true" className="hidden sm:inline text-zinc-700">·</span>
                    <span>Counselling begins 7 June 2027</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                  {isPeak ? (
                    peakConfig.hero.buttons
                      .filter((btn) => btn.visible)
                      .sort((a, b) => a.order - b.order)
                      .map((btn) => {
                        const isPrimaryGreen = btn.style === 'primary-green';
                        const isMutedOutline = btn.style === 'muted-outline';
                        const isCompactSubtle = btn.style === 'compact-subtle';
                        const isAmberGlass = btn.style === 'amber-glass';
                        const isCyanGlass = btn.style === 'cyan-glass';
                        const isShimmerEmerald = btn.style === 'shimmer-emerald';
                        const isShimmerWhite = btn.style === 'shimmer-white';

                        const btnCls = isPrimaryGreen
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-zinc-950 font-display font-black px-7 py-3.5 rounded-full shadow-[0_0_24px_rgba(52,211,153,0.45)] hover:shadow-[0_0_32px_rgba(52,211,153,0.65)] min-h-[50px] transition-all'
                          : isMutedOutline
                            ? 'border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 opacity-75 hover:opacity-100 px-5 py-3 rounded-xl text-[14px] font-semibold min-h-[50px] transition-all'
                            : isCompactSubtle
                              ? 'border border-white/10 bg-black/40 hover:bg-white/5 text-zinc-400 hover:text-white px-3.5 py-2 rounded-lg text-xs font-medium transition-all'
                              : isAmberGlass
                                ? 'border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 px-5 py-3 rounded-xl text-[14px] font-semibold min-h-[50px] transition-all'
                                : isCyanGlass
                                  ? 'border border-cyan-400/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 px-5 py-3 rounded-xl text-[14px] font-semibold min-h-[50px] transition-all'
                                  : isShimmerEmerald
                                    ? 'btn-shimmer-action border-emerald-400/35 px-6 py-3.5 rounded-xl text-[14.5px] font-semibold min-h-[50px]'
                                    : isShimmerWhite
                                      ? 'btn-shimmer-action px-6 py-3.5 rounded-xl text-[14.5px] font-semibold min-h-[50px]'
                                      : 'border border-white/20 bg-white/5 hover:bg-white/10 text-white px-5 py-3 rounded-xl text-[14px] font-semibold min-h-[50px]';

                        const handleClick = () => {
                          switch (btn.action) {
                            case 'enroll_popup':
                              setEnrollModalOpen(true);
                              break;
                            case 'scroll_cards':
                              document
                                .getElementById('counselling-cards')
                                ?.scrollIntoView({ behavior: 'smooth' });
                              break;
                            case 'subscription':
                              handleRouteSubscription();
                              break;
                            case 'booking_modal':
                              setSeason2ModalOpen(true);
                              break;
                            case 'external':
                              if (btn.externalUrl) window.open(btn.externalUrl, '_blank');
                              break;
                            default:
                              break;
                          }
                        };

                        return (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={handleClick}
                            className={`${btnCls} inline-flex items-center justify-center gap-2 cursor-pointer group whitespace-nowrap active:scale-95`}
                          >
                            {btn.action === 'enroll_popup' ? (
                              <Sparkles
                                className={`w-4 h-4 shrink-0 ${isPrimaryGreen ? 'text-zinc-950' : 'text-emerald-400'}`}
                                aria-hidden="true"
                              />
                            ) : btn.action === 'scroll_cards' ? (
                              <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <Bell className={`${isCompactSubtle ? 'w-3.5 h-3.5' : 'w-4 h-4'} shrink-0`} aria-hidden="true" />
                            )}
                            <span>{resolvePlaceholders(btn.label, nsicgpConfig)}</span>
                            {isPrimaryGreen && (
                              <ArrowRight className="w-4 h-4 shrink-0 text-zinc-950 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          document
                            .getElementById('counselling-cards')
                            ?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="btn-shimmer-action inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-[14.5px] font-semibold min-h-[50px] cursor-pointer group border-emerald-400/35"
                      >
                        <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Free Guides &amp; Checklists</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSeason2ModalOpen(true)}
                        className="btn-shimmer-action inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-[14.5px] font-semibold min-h-[50px] cursor-pointer group"
                      >
                        <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Season 2 Booking</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRouteSubscription}
                        className="btn-quick-green-pill inline-flex items-center justify-center gap-2 px-6 py-3.5 text-[14.5px] font-semibold min-h-[50px] cursor-pointer group"
                      >
                        <span>Free vs. Paid Guide</span>
                        <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>

              </div>
            </div>

            {/* Right: Wider Monumental Season 1 Outcomes Card + Quiet Split Season Status */}
            <div className="lg:col-span-7 space-y-3">
              <NsicgpStatsArtCard theme={peakConfig.heroRight.statsCardTheme} />

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#111114] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-semibold text-zinc-300">
                      Season 1 · 2026
                    </p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Completed · 35+ mentored
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isPeak) {
                      setEnrollModalOpen(true);
                    } else {
                      setSeason2ModalOpen(true);
                    }
                  }}
                  className="rounded-xl bg-[#141418] hover:bg-[#1a1a20] border border-white/[0.14] hover:border-white/[0.28] px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer group"
                >
                  <div>
                    <p className="font-display text-sm font-semibold text-white">
                      {isPeak
                        ? (peakConfig.heroRight.statusCardRight.heading || 'Counselling Live Now')
                        : 'Season 2 · 2027'}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {isPeak
                        ? (peakConfig.heroRight.statusCardRight.subtext || 'Join Active Batch · Immediate Access')
                        : 'Advance booking open · 7 June'}
                    </p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-zinc-400 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>

      {/* Matte Black Dropdown for Full NSICGP Program Details, T&Cs, Season 2 Card & Season 1 Proof */}
      <section className="border-b border-white/[0.06] bg-transparent">
        <div className={`${THEME_CLASSES.container} py-6 sm:py-8`}>
          <button
            type="button"
            onClick={() => setProgramDetailsOpen((prev) => !prev)}
            aria-expanded={programDetailsOpen}
            aria-controls="nsicgp-program-details-dropdown"
            className={`group relative overflow-hidden w-full rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left cursor-pointer transition-all duration-200 bg-[#101114] hover:bg-[#15161a] border ${
              programDetailsOpen
                ? 'border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_16px_36px_-20px_rgba(0,0,0,0.9)]'
                : 'border-white/[0.12] hover:border-white/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_14px_30px_-18px_rgba(0,0,0,0.88)]'
            }`}
          >
            <div className="relative z-10 flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <span className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/[0.12] text-zinc-200 flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                    Full Program Overview
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    · 4 Passes · Terms &amp; Conditions · Season 1 Proof
                  </span>
                </div>
                <h2 className="font-display text-lg sm:text-2xl font-bold text-white tracking-tight leading-snug">
                  {programDetailsOpen
                    ? 'Hide NSICGP Program Details, Terms & Season 1 Proof'
                    : 'Tap to View Full NSICGP Program Details, Terms & Season 1 Proof'}
                </h2>
              </div>
            </div>

            <div className="relative z-10 inline-flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t border-white/[0.1] sm:border-t-0">
              <span className="px-4 py-2 rounded-full bg-white text-[#09090B] text-xs font-bold tracking-tight group-hover:bg-zinc-200 transition-colors whitespace-nowrap">
                {programDetailsOpen ? 'Collapse Details' : 'Open Details'}
              </span>
              <span className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.14] flex items-center justify-center text-white shrink-0">
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-300 ${
                    programDetailsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </span>
            </div>
          </button>

          <div
            id="nsicgp-program-details-dropdown"
            aria-hidden={!programDetailsOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              programDetailsOpen
                ? 'grid-rows-[1fr] opacity-100 mt-10 sm:mt-12'
                : 'grid-rows-[0fr] opacity-0'
            }`}
          >
            <div className="overflow-hidden">
              <div className="space-y-8 sm:space-y-10 pb-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 max-w-4xl">
                  <div className="max-w-2xl space-y-2">
                    <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em] text-white">
                      What You Actually Get
                    </h2>
                    <p className="text-[14px] sm:text-[15px] text-zinc-400 leading-relaxed">
                      Season 2 advance booking is open at {priceLabel}. Counselling begins 7 June 2027 — what the Starter Package covers:
                    </p>
                  </div>
                  <span className="sm:hidden text-[11px] font-mono text-zinc-500 shrink-0">
                    Swipe to view all 4 passes →
                  </span>
                </div>

          <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-4 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-5">
            {DELIVERABLE_PASSES.map((item) => (
              <div
                key={item.id}
                className="lanyard-pass-card group p-5 pt-4 flex flex-col justify-between min-h-[310px] sm:min-h-[330px] w-[82vw] max-w-[310px] shrink-0 snap-center sm:w-auto sm:shrink sm:max-w-none"
              >
                {/* Top Punch-Hole Slot + Minimal Brand Header */}
                <div className="space-y-4">
                  <div className="lanyard-slot mx-auto" aria-hidden="true" />
                  <div className="flex items-center justify-between text-[12px] font-medium text-zinc-200">
                    <span className="font-display font-semibold tracking-tight">
                      NSICGP · 2027
                    </span>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {item.number}
                    </span>
                  </div>
                </div>

                {/* Centered Custom Vector Illustration for This Deliverable */}
                <div className="my-5 flex items-center justify-center">
                  <DeliverableShape shape={item.shape} />
                </div>

                {/* Bottom Pass Metadata */}
                <div className="space-y-1.5">
                  <h3 className="font-display text-xl font-bold text-white leading-tight tracking-[-0.02em]">
                    {item.title}
                  </h3>
                  <p className="text-xs font-medium text-zinc-400">
                    {item.subtitle}
                  </p>
                  <p className="text-[12.5px] text-zinc-500 leading-relaxed pt-1">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Starter Package Summary List + Discreet Terms & Conditions Dropdown */}
          <div className="pt-4 border-t border-white/[0.08] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="space-y-2">
                <h3 className="font-display text-base font-bold text-white">
                  Included After Verification
                </h3>
                <ul className="space-y-1.5 text-sm text-zinc-300 leading-relaxed">
                  {STARTER_PACKAGE_BULLETS.map((bullet, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0 mt-2" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-base font-bold text-white">
                  Current Availability &amp; How Access Works
                </h3>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Season 2 advance booking is open at {priceLabel}. Counselling begins 7 June 2027. Students can complete advance booking via the Google Form on the Subscription page and receive group invites and guide materials by email after verification. Meanwhile, all 8 counselling checklists below and all 10 College Space degrees remain completely free.
                </p>
              </div>
            </div>

            <NsicgpTermsAccordion />
          </div>

          {/* Compact Conversion Card with Mini ₹139 Art Swatch */}
          <div className="rounded-2xl bg-[#111114] border border-white/[0.1] p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
              <div className="shrink-0">
                <PriceArtCard
                  compact
                  duration={1250}
                  priceSessionKey="nsicgp_card_price_139"
                  animateTrigger={programDetailsOpen}
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Season 2 advance booking is open at {priceLabel}
                </h3>
                <p className="text-sm text-zinc-400 max-w-xl">
                  Season 2 advance booking is open at {priceLabel}. Counselling begins 7 June 2027. Book via the Subscription page or compare Free vs. Paid Guide details.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSeason2ModalOpen(true)}
                className="btn-shimmer-action inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold min-h-[48px] cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Season 2 Booking</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('subscription')}
                className="btn-quick-green-pill inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold min-h-[48px] cursor-pointer whitespace-nowrap"
              >
                <span>Free vs. Paid Guide</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Relocated NSICGP Program Mentor Card */}
          <div className="counselling-card-dark p-4 sm:p-5 flex items-center gap-4 sm:gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-white/20 bg-zinc-900 shrink-0 shadow-[0_12px_28px_-10px_rgba(0,0,0,0.85)]">
              {!mentorImgError ? (
                <img
                  src={CHANNEL.mentorAvatarUrl}
                  alt={`${CHANNEL.creatorName}, Program Mentor for NSICGP`}
                  referrerPolicy="no-referrer"
                  onError={() => setMentorImgError(true)}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-xl font-bold text-white">
                  AJ
                </div>
              )}
            </div>

            <div className="relative z-10 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Program Mentor
                </span>
                <span className="text-[11px] font-mono text-zinc-500">
                  · NSICGP Season 1 &amp; 2
                </span>
              </div>
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                  {CHANNEL.creatorName}
                </h3>
                <BadgeCheck className="w-4 h-4 text-white fill-zinc-700 shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[12.5px] sm:text-[13px] text-zinc-300 leading-snug">
                Personally mentored 35+ students through Season 1 preference orders, document verification &amp; admission rounds.
              </p>
            </div>
          </div>

          {/* Season 1 Proof Gallery */}
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                Proof from Season 1
              </h3>
              <div className="flex items-center gap-2">
                <span className="sm:hidden text-[11px] font-mono text-zinc-500">
                  Swipe proofs →
                </span>
                <p className="hidden sm:inline text-xs font-mono text-zinc-500">
                  Redacted documents &amp; cohort survey · Click to zoom
                </p>
              </div>
            </div>

            <div className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:gap-5">
              {NSICGP_PROOFS.map((proof) => (
                <button
                  key={proof.id}
                  type="button"
                  onClick={() => setSelectedProof(proof)}
                  className="rounded-2xl overflow-hidden bg-[#111114] border border-white/[0.1] hover:border-white/[0.24] transition-colors group text-left flex flex-col cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white w-[82vw] max-w-[310px] shrink-0 snap-center sm:w-auto sm:shrink sm:max-w-none"
                >
                  <div className="relative aspect-[16/11] w-full overflow-hidden bg-white border-b border-white/[0.1]">
                    <img
                      src={proof.imageUrl}
                      alt={proof.alt}
                      loading="lazy"
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/65 backdrop-blur-sm text-white/90 flex items-center justify-center opacity-85 group-hover:opacity-100 transition-opacity"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5 flex-1">
                    <p className="font-mono text-[11px] text-zinc-400">
                      {proof.label}
                    </p>
                    <h4 className="font-display text-[17px] font-bold text-white leading-snug">
                      {proof.title}
                    </h4>
                    <p className="text-[12.5px] text-zinc-400 leading-relaxed">
                      {proof.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Preserved 9 Counselling Resource Cards (Dark Smoked Glassmorphic + 2 Blue Hot Cards) */}
      <section id="counselling-cards" className="bg-obsidian-grid scroll-mt-24">
        <div className={`${THEME_CLASSES.container} py-12 sm:py-16 space-y-8`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Counselling Guides &amp; Action Cards
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Free checklists, official portal shortcuts, and highlighted tracks for IAT &amp; NEST.
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-500">9 resources</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {COUNSELLING_RESOURCES.slice().sort((a, b) => {
              if (!isPeak || !peakConfig.cardsPriority.order?.length) return 0;
              const aIdx = peakConfig.cardsPriority.order.indexOf(a.id);
              const bIdx = peakConfig.cardsPriority.order.indexOf(b.id);
              return (aIdx === -1 ? 99 : aIdx) - (bIdx === -1 ? 99 : bIdx);
            }).map((item, idx) => {
              const isBlueHotCard = HOT_CARD_IDS.has(item.id);
              const hiddenOnMobile = !showAllMobileGuides && !isBlueHotCard && idx > 2;
              const rawMeta = CARD_META_MAP[item.id] ?? {
                kicker: 'Resource',
                meta: item.status,
                chips: ['IAT', 'NEST'] as [string, string],
                highlight: 'Free',
                highlightSub: 'Checklist guide',
                ctaLabel: 'Open Guide',
                saveLabel: 'Save',
              };

              const nestStatus = item.id === 'nest-eoi' ? resolveNestEoiStatus(peakConfig.cardsPriority.nestEoiWindow) : null;

              const meta = {
                ...rawMeta,
                kicker: isPeak && item.id === 'paid-support'
                  ? (peakConfig.cardsPriority.cardOverrides['paid-support']?.kicker || 'Live Program · Active Now')
                  : rawMeta.kicker,
                meta: isPeak && nestStatus
                  ? nestStatus.label
                  : rawMeta.meta,
                highlight: isPeak && item.id === 'paid-support'
                  ? priceLabel
                  : rawMeta.highlight.replace(/₹139/g, priceLabel),
                highlightSub: isPeak && item.id === 'paid-support'
                  ? (peakConfig.cardsPriority.cardOverrides['paid-support']?.highlightSub || 'Counselling live · Immediate onboarding')
                  : rawMeta.highlightSub,
                ctaLabel: isPeak && item.id === 'paid-support'
                  ? (peakConfig.cardsPriority.cardOverrides['paid-support']?.ctaLabel || 'Enroll Now')
                  : rawMeta.ctaLabel,
              };

              const cardClass = isBlueHotCard
                ? 'counselling-card-blue'
                : 'counselling-card-dark';

              const innerContent = (
                <div className="relative z-10 p-5 sm:p-7 flex flex-col justify-between gap-5 sm:gap-7 h-full text-left">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`w-11 h-11 rounded-full bg-white flex items-center justify-center shrink-0 shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)] ${
                        isBlueHotCard ? 'text-[#0E43DE]' : 'text-[#111114]'
                      }`}
                    >
                      <ResourceIcon icon={item.icon} />
                    </span>

                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                        isBlueHotCard ? 'text-blue-100' : 'text-zinc-300'
                      }`}
                    >
                      <span>{meta.saveLabel}</span>
                      {isBlueHotCard ? (
                        <Flame className="w-3.5 h-3.5 fill-white text-white" aria-hidden="true" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5 fill-white/80 text-white/80" aria-hidden="true" />
                      )}
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <span className="font-display text-[17px] font-medium text-white tracking-[-0.01em]">
                        {meta.kicker}
                      </span>
                      <span
                        className={`text-[12px] ${
                          isBlueHotCard ? 'text-blue-100/75' : 'text-zinc-300/65'
                        }`}
                      >
                        {meta.meta}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-display text-[22px] sm:text-[24px] font-semibold tracking-[-0.025em] leading-[1.18] text-white">
                        {item.title}
                      </h3>
                      <p
                        className={`text-[13px] leading-relaxed ${
                          isBlueHotCard ? 'text-blue-50/75' : 'text-zinc-300/70'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>

                    <p
                      className={`text-xs font-mono pt-0.5 ${
                        isBlueHotCard ? 'text-blue-100/85' : 'text-zinc-400'
                      }`}
                    >
                      {meta.chips.join(' · ')}
                    </p>
                  </div>

                  <div
                    className={`pt-4 mt-auto border-t flex items-center justify-between gap-3 ${
                      isBlueHotCard ? 'border-white/[0.24]' : 'border-white/[0.18]'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-display text-[20px] sm:text-[22px] font-bold tracking-tight text-white tabular-nums block leading-none">
                        {meta.highlight.replace(/₹139/g, priceLabel)}
                      </span>
                      <span
                        className={`mt-1.5 text-[11.5px] block truncate ${
                          isBlueHotCard ? 'text-blue-100/70' : 'text-zinc-400'
                        }`}
                      >
                        {meta.highlightSub}
                      </span>
                    </div>

                    <span className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-[6px] bg-white text-[#09090B] text-[12px] font-semibold shadow-[0_6px_16px_-6px_rgba(0,0,0,0.45)] group-hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0">
                      <span>{meta.ctaLabel}</span>
                      {item.actionType === 'external' && (
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </div>
              );

              if (item.actionType === 'external' && item.externalUrl) {
                return (
                  <a
                    key={item.id}
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${cardClass} group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      hiddenOnMobile ? 'hidden sm:block' : 'block'
                    }`}
                  >
                    {innerContent}
                  </a>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCardClick(item)}
                  className={`${cardClass} group w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                    hiddenOnMobile ? 'hidden sm:block' : 'block'
                  }`}
                >
                  {innerContent}
                </button>
              );
            })}
          </div>

          <div className="sm:hidden mt-5">
            <button
              type="button"
              onClick={() => setShowAllMobileGuides((prev) => !prev)}
              className="w-full py-3 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.14] text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
            >
              {showAllMobileGuides
                ? 'Show fewer counselling guides'
                : `Show all ${COUNSELLING_RESOURCES.length} checklists & portals`}
            </button>
          </div>
        </div>
      </section>

      {/* Solo Founder Strip */}
      <section className={`${THEME_CLASSES.container} py-12 sm:py-16`}>
        <div className="framed-card p-2">
          <div className="framed-card-inner p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border border-white/15 bg-zinc-900 shrink-0">
                {!portraitError ? (
                  <img
                    src={CHANNEL.portraitUrl}
                    alt={BRAND_INFO.creatorName}
                    referrerPolicy="no-referrer"
                    onError={() => setPortraitError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-display text-xl font-bold text-white">
                    AJ
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    {BRAND_INFO.creatorName}
                  </h2>
                  <BadgeCheck className="w-5 h-5 text-white fill-zinc-700 shrink-0" aria-hidden="true" />
                </div>
                <p className="text-sm text-zinc-300 font-medium">
                  {BRAND_INFO.creatorInstitution} · {CHANNEL.name}
                </p>
                <p className="text-sm text-zinc-400 max-w-2xl leading-relaxed">
                  {BRAND_INFO.creatorBio}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href={CHANNEL.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-yt-pill inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold min-h-[44px]"
              >
                <YouTubeLogo className="w-4 h-3 shrink-0" />
                <span>YouTube Channel</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => onNavigatePage('institutes')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-full border border-white/[0.14] text-zinc-200 hover:text-white hover:border-white/30 transition-colors min-h-[44px] cursor-pointer"
              >
                <span>Browse 12 Institutes</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Tabbed Exam Updates Panel */}
      <section className={`${THEME_CLASSES.container} pb-16 sm:pb-24`}>
        <div className="framed-card p-2">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
            <aside className="lg:col-span-4 framed-card-inner p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Exam Updates
                </h2>
                <nav
                  aria-label="Exam update categories"
                  className="mt-5 flex flex-row lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-1"
                >
                  {EXAM_UPDATE_TABS.map((tab, idx) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTabIndex(idx)}
                      className={`whitespace-nowrap px-4 py-2.5 rounded-xl text-sm font-medium text-left transition-colors cursor-pointer border ${
                        idx === activeTabIndex
                          ? 'bg-white text-[#09090B] border-white font-semibold'
                          : 'bg-white/[0.03] text-zinc-300 border-white/[0.07] hover:text-white hover:bg-white/[0.07]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </nav>
              </div>

              <div className="hidden lg:flex items-center gap-2 pt-3 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={handlePrevTab}
                  aria-label="Previous exam update tab"
                  className="w-10 h-10 rounded-full border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextTab}
                  aria-label="Next exam update tab"
                  className="w-10 h-10 rounded-full border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.1] text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="ml-2 font-mono text-xs text-zinc-500">
                  {activeTabIndex + 1} / {EXAM_UPDATE_TABS.length}
                </span>
              </div>
            </aside>

            <div className="lg:col-span-8 framed-card-inner p-5 sm:p-7 flex flex-col gap-5">
              <div className="pb-4 border-b border-white/[0.07]">
                <h3 className="font-display text-2xl font-bold text-white">
                  {activeTab.heading}
                </h3>
                <p className="mt-1 text-sm text-zinc-400">{activeTab.subtitle}</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {activeTab.items.map((update, idx) => (
                  <div
                    key={`${activeTab.id}-${idx}`}
                    className="rounded-xl bg-[#111114] border border-white/[0.08] p-4 sm:p-5 space-y-1.5"
                  >
                    <p className="font-mono text-[11px] text-zinc-400">
                      {update.category}
                    </p>
                    <h4 className="font-display text-[17px] font-bold text-white leading-snug">
                      {update.title}
                    </h4>
                    <p className="text-[13.5px] text-zinc-400 leading-relaxed">
                      {update.description.replace(/₹139/g, priceLabel)}
                    </p>
                    <p className="pt-1 font-mono text-[11.5px] text-zinc-500">
                      {update.dateInfo}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Season 2 (2027) Release Alert Modal */}
      {season2ModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="season2-modal-title"
          onClick={() => setSeason2ModalOpen(false)}
        >
          <div
            className="counselling-card-blue w-full max-w-lg p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3
                  id="season2-modal-title"
                  className="font-display text-2xl font-bold text-white"
                >
                  NSICGP Season 2 · Advance Booking
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSeason2ModalOpen(false)}
                aria-label="Close Season 2 notice"
                className="w-9 h-9 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-blue-50/90 leading-relaxed">
              Season 2 advance booking is open at <strong className="text-white">{priceLabel}</strong>. Counselling begins <strong className="text-white">7 June 2027</strong> with the IISER Counselling Help Starter Package.
            </p>

            <div className="rounded-xl bg-black/25 border border-white/20 p-4 space-y-1.5 text-xs text-blue-50/90">
              <p className="font-semibold text-white">What the Paid Guide Includes</p>
              <p>• Telegram &amp; Discord separate group access, counselling resources, choice filling PDF, IISER guidance materials, and post-IISER career resources + Free ML Group Access.</p>
              <p>• Advance booking is open now via the Google Form on the Subscription page — all IAT/NEST checklists, College Space degrees, and Institute directory remain 100% free.</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSeason2ModalOpen(false);
                  onNavigatePage('subscription');
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-[#09090B] text-sm font-bold hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <span>Advance Book ({priceLabel})</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <a
                href={`mailto:${CHANNEL.email}?subject=NSICGP%20Season%202%20(2027)%20Booking%20Question`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white/15 border border-white/30 text-white text-sm font-semibold hover:bg-white/25 transition-colors"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Email Support</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* In-App Guide Checklist Modal */}
      {selectedGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
          onClick={() => setSelectedGuide(null)}
        >
          <div
            className="framed-card w-full max-w-xl p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="framed-card-inner p-6 sm:p-7 space-y-5 max-h-[82vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs text-zinc-400">
                    {selectedGuide.status}
                  </p>
                  <h3
                    id="guide-modal-title"
                    className="font-display text-2xl font-bold text-white leading-tight"
                  >
                    {selectedGuide.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGuide(null)}
                  aria-label="Close guide"
                  className="w-9 h-9 rounded-full border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.12] text-zinc-200 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[14.5px] text-zinc-300 leading-relaxed">
                {selectedGuide.guideSummary}
              </p>

              <div className="space-y-2.5">
                <p className="font-mono text-xs text-zinc-500">
                  Key Checklist Steps
                </p>
                <ul className="space-y-2.5">
                  {selectedGuide.checklist.map((step, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm text-zinc-200 leading-relaxed rounded-xl bg-[#111114] border border-white/[0.07] p-3"
                    >
                      <span className="w-5 h-5 rounded-full bg-white/[0.1] border border-white/[0.18] text-white flex items-center justify-center shrink-0 mt-0.5 text-[11px] font-bold">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {selectedGuide.officialNote && (
                <p className="text-xs font-mono text-zinc-400">
                  {selectedGuide.officialNote}
                </p>
              )}
            </div>

            <div className="framed-card-footer px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <a
                href="https://www.iiseradmission.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
              >
                <span>Official IISER Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setSelectedGuide(null);
                  onNavigatePage('subscription');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#09090B] text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                <span>Free vs. Paid Guide</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Size Proof Screenshot Lightbox Modal */}
      {selectedProof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="proof-modal-title"
          onClick={() => setSelectedProof(null)}
        >
          <div
            className="counselling-card-dark w-full max-w-4xl p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 flex items-start justify-between gap-4 border-b border-white/[0.1]">
              <div className="space-y-0.5">
                <p className="font-mono text-[11px] text-zinc-400">
                  {selectedProof.label}
                </p>
                <h3
                  id="proof-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-white"
                >
                  {selectedProof.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProof(null)}
                aria-label="Close proof preview"
                className="w-9 h-9 rounded-full border border-white/[0.16] bg-white/[0.06] hover:bg-white/[0.14] text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 bg-white rounded-b-[10px] max-h-[70vh] overflow-auto flex items-center justify-center">
              <img
                src={selectedProof.imageUrl}
                alt={selectedProof.alt}
                className="max-w-full h-auto rounded-md"
              />
            </div>

            <div className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-[13px] text-zinc-300 leading-relaxed max-w-2xl">
                {selectedProof.caption}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedProof(null);
                  if (isPeak) {
                    setEnrollModalOpen(true);
                  } else {
                    setSeason2ModalOpen(true);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#09090B] text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer shrink-0"
              >
                <span>{isPeak ? `Enroll in NSICGP (${priceLabel})` : 'Season 2 Booking'}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Perk-Card Peak Enroll Modal */}
      <PeakEnrollModal
        isOpen={enrollModalOpen}
        onClose={() => setEnrollModalOpen(false)}
        onNavigatePage={onNavigatePage}
        config={peakConfig}
        resolvedPrice={priceLabel}
      />

      {/* Important Dates Schedule Modal */}
      {importantDatesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setImportantDatesModalOpen(false)}
        >
          <div
            className="rounded-2xl bg-[#121217] border border-white/20 max-w-lg w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-400" />
                <span>IISER Counselling Rounds Schedule</span>
              </h3>
              <button
                type="button"
                onClick={() => setImportantDatesModalOpen(false)}
                className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto">
              {peakConfig.cardsPriority.importantDates?.rounds?.map((rnd) => (
                <div key={rnd.id} className="p-3.5 rounded-xl bg-black/50 border border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">{rnd.name}</span>
                  </div>
                  <p className="text-xs text-zinc-300">{rnd.note}</p>
                  <p className="text-[11px] font-mono text-zinc-500 pt-1">
                    Window: {rnd.startIsoIst ? rnd.startIsoIst.slice(0, 10) : ''} to {rnd.endIsoIst ? rnd.endIsoIst.slice(0, 10) : ''}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <a
                href="https://www.iiseradmission.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white"
              >
                <span>Official Portal</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setImportantDatesModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-white text-zinc-950 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
