import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Lock,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { INSTITUTES, InstituteRecord, PageId } from '../data/iatxPortalData';
import {
  calculateApproximateOverallRank,
  evaluateProgramStanding,
  PREDICTOR_CATEGORIES,
  PREDICTOR_PROGRAMS,
  type PredictorCategory,
  type PredictorProgram,
  type ProgramStanding,
} from '../data/rankPredictorData';
import { useFirebase } from './FirebaseProvider';
import {
  canAccessCollegeDecider,
  DEFAULT_ACCESS_CONFIG,
  loadDeciderAccessConfig,
} from '../features/collegeDecider/storage';
import type { DeciderAccessConfig } from '../features/collegeDecider/types';
import { subscribeRoadmapConfig } from '../features/roadmapGenerator/storage';

interface RankPredictorPageProps {
  onNavigatePage: (page: PageId) => void;
}

type TabId = 'score' | 'explore' | 'guidance';
type ScoreMode = 'target' | 'marks';
type SupportedCategory = 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS';

const SUPPORTED_CATEGORIES: SupportedCategory[] = [
  'General',
  'OBC-NCL',
  'SC',
  'ST',
  'EWS',
];

const OFFICIAL_PORTAL = 'https://www.iiseradmission.in';

const IISER_INSTITUTES: InstituteRecord[] = INSTITUTES.filter(
  (inst) => inst.category === 'iiser'
);

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function IiserLogoChip({
  institute,
  zIndex,
}: {
  institute: InstituteRecord;
  zIndex: number;
}) {
  const [srcIdx, setSrcIdx] = useState(0);
  const domain = getHostname(institute.officialUrl);
  const candidates = [
    institute.logoUrl,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
  ];

  return (
    <a
      href={institute.officialUrl}
      target="_blank"
      rel="noopener noreferrer"
      style={{ zIndex }}
      title={institute.name}
      aria-label={`Open ${institute.name} official website`}
      className="relative inline-flex items-center justify-center w-[34px] h-[34px] sm:w-10 sm:h-10 rounded-full bg-white ring-[1.5px] sm:ring-2 ring-white/95 overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 active:scale-105 hover:!z-30 p-[3px] sm:p-1 shadow-[0_3px_10px_rgba(15,23,42,0.16)] sm:shadow-[0_4px_12px_rgba(15,23,42,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 focus-visible:!z-30"
    >
      {srcIdx < candidates.length ? (
        <img
          src={candidates[srcIdx]}
          alt={`${institute.name} logo`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setSrcIdx((prev) => prev + 1)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[8.5px] sm:text-[9px] font-bold text-[#0F171E] tracking-tight select-none">
          {institute.monogram}
        </span>
      )}
    </a>
  );
}

const GUIDANCE_QUESTIONS: {
  id: 'horizon' | 'exam' | 'hardest' | 'trouble' | 'mocks';
  question: string;
  options: { value: string; label: string }[];
}[] = [
  {
    id: 'horizon',
    question: 'How long until your exam?',
    options: [
      { value: '3', label: '3 months' },
      { value: '6', label: '6 months' },
      { value: '12', label: '12 months' },
      { value: '24', label: '24 months' },
    ],
  },
  {
    id: 'exam',
    question: 'What are you preparing for?',
    options: [
      { value: 'jee-iat', label: 'JEE + IAT/NEST' },
      { value: 'iat-only', label: 'IAT only' },
      { value: 'neet-iat', label: 'NEET + IAT' },
    ],
  },
  {
    id: 'hardest',
    question: 'Which subject feels hardest?',
    options: [
      { value: 'Physics', label: 'Physics' },
      { value: 'Chemistry', label: 'Chemistry' },
      { value: 'Maths', label: 'Maths' },
      { value: 'Biology', label: 'Biology' },
      { value: 'Not sure', label: 'Not sure' },
    ],
  },
  {
    id: 'trouble',
    question: 'What troubles you most?',
    options: [
      { value: 'Concepts', label: 'Concepts' },
      { value: 'Speed', label: 'Speed' },
      { value: 'Negative marking', label: 'Silly mistakes / negative marking' },
      { value: 'Consistency', label: 'Consistency' },
    ],
  },
  {
    id: 'mocks',
    question: 'How often do you take mock tests?',
    options: [
      { value: 'weekly', label: 'Weekly or more' },
      { value: 'sometimes', label: 'Sometimes' },
      { value: 'not-yet', label: 'Not yet' },
    ],
  },
];

function displayValue(val?: string | null): string {
  if (!val) return 'Not available';
  const trimmed = val.trim();
  if (!trimmed || trimmed === '-') return 'Not available';
  return trimmed;
}

function formatClosingRank(val?: string | null): string {
  const clean = displayValue(val);
  if (clean === 'Not available') return clean;
  return clean;
}

function hasAsterisk(val?: string | null): boolean {
  return Boolean(val && val.includes('*'));
}

function clampMarks(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const val = parseFloat(trimmed);
  if (isNaN(val)) return null;
  return Math.min(240, Math.max(0, val));
}

function UnsupportedCategoryCard({ category }: { category: 'PwD' | 'KM' }) {
  return (
    <div className="bg-white rounded-[28px] border border-[#E5E7EB] p-7 sm:p-10 text-center space-y-4">
      <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] tracking-tight">
        {category === 'KM' ? 'Kashmiri Migrant (KM)' : 'PwD'}
      </h3>
      <p className="text-sm sm:text-[15px] text-zinc-600 max-w-md mx-auto leading-relaxed">
        No reliable estimate for this category yet
      </p>
      <div className="pt-1">
        <a
          href={OFFICIAL_PORTAL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F171E] hover:bg-black text-white text-sm font-semibold transition-colors"
        >
          <span>Check iiseradmission.in</span>
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}

function DisclaimerLine() {
  return (
    <p className="text-xs text-zinc-500 text-center leading-relaxed">
      Estimates are based on past trends, not official cutoffs. Verify at{' '}
      <a
        href={OFFICIAL_PORTAL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-600 hover:text-blue-700 underline underline-offset-2 font-medium"
      >
        iiseradmission.in
      </a>
      .
    </p>
  );
}

interface PastYearRowsProps {
  program: PredictorProgram;
  category: SupportedCategory;
}

function PastYearRows({ program, category }: PastYearRowsProps) {
  if (category !== 'General') {
    return (
      <p className="text-xs text-zinc-500">
        Past-year {category} closing ranks: <span className="font-medium text-zinc-700">Not available</span>
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5">
        <span className="text-[11px] font-medium text-zinc-500 block">
          2024 · Category rank
        </span>
        <span className="text-sm font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2024)}
        </span>
      </div>
      <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5">
        <span className="text-[11px] font-medium text-zinc-500 block">
          2025 · Category rank
        </span>
        <span className="text-sm font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2025)}
        </span>
      </div>
      <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5">
        <span className="text-[11px] font-medium text-zinc-500 block">
          2026 · Overall CRL
        </span>
        <span className="text-sm font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2026)}
        </span>
      </div>
      <div className="rounded-2xl bg-[#F4F5F7] px-3.5 py-2.5">
        <span className="text-[11px] font-medium text-zinc-500 block">
          2026 · Marks
        </span>
        <span className="text-sm font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.marks2026)}
        </span>
      </div>
    </div>
  );
}

interface ScoreSnapshot {
  marks: number;
  category: PredictorCategory;
  programId: number | 'all';
}

export function RankPredictorPage({ onNavigatePage }: RankPredictorPageProps) {
  const {
    user,
    authReady,
    profileReady,
    subscriptionsLoaded,
    accountStatus,
    isAdmin,
    hasActiveSubscription,
    openAuthModal,
    refreshSubscriptions,
  } = useFirebase();
  const [deciderAccessConfig, setDeciderAccessConfig] =
    useState<DeciderAccessConfig>(DEFAULT_ACCESS_CONFIG);
  const [accessLoaded, setAccessLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void refreshSubscriptions();
    void loadDeciderAccessConfig(true)
      .then((cfg) => {
        if (active) setDeciderAccessConfig(cfg);
      })
      .catch(() => {
        // Fallback stays subscribers_only
      })
      .finally(() => {
        if (active) setAccessLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [refreshSubscriptions]);

  const isSubscriber = hasActiveSubscription('nsicgp_season_2');
  const isEligibleForDecider = useMemo(
    () =>
      canAccessCollegeDecider({
        authReady,
        profileReady,
        subscriptionsLoaded,
        accessLoaded,
        user: user ? { uid: user.uid, emailVerified: user.emailVerified } : null,
        accountStatus,
        isSubscriber,
        accessConfig: deciderAccessConfig,
      }),
    [
      authReady,
      profileReady,
      subscriptionsLoaded,
      accessLoaded,
      user,
      accountStatus,
      isSubscriber,
      deciderAccessConfig,
    ]
  );

  const handleOpenDecider = () => {
    if (!isEligibleForDecider) return;
    onNavigatePage('college-decider');
  };

  const [roadmapConfig, setRoadmapConfig] = useState<{ enabled: boolean }>({ enabled: false });

  useEffect(() => {
    const unsub = subscribeRoadmapConfig((cfg) => {
      setRoadmapConfig({ enabled: cfg.enabled });
    });
    return () => unsub();
  }, []);

  const showRoadmapBtn = roadmapConfig.enabled || isAdmin;

  const [activeTab, setActiveTab] = useState<TabId>('score');

  // TAB 1: Two separate features (Left: Target Marks & Closing Rank | Right: Marks to Rank)
  const [scoreMode, setScoreMode] = useState<ScoreMode>('target');

  // Left feature: Category + Programme only -> VERY BIG Target Marks & Closing Rank
  const [lookupCategory, setLookupCategory] = useState<PredictorCategory>('General');
  const [lookupProgramId, setLookupProgramId] = useState<number>(PREDICTOR_PROGRAMS[0].id);
  const [showLookupPastYears, setShowLookupPastYears] = useState(false);

  // Right feature: Marks -> Estimated Rank (plus optional programme standing check)
  const [scoreMarksInput, setScoreMarksInput] = useState('');
  const [scoreCategory, setScoreCategory] = useState<PredictorCategory | ''>('');
  const [scoreProgramId, setScoreProgramId] = useState<number | 'all'>('all');
  const [submittedScore, setSubmittedScore] = useState<ScoreSnapshot | null>(null);
  const [inputsChangedAfterSubmit, setInputsChangedAfterSubmit] = useState(false);
  const [expandedScoreIds, setExpandedScoreIds] = useState<Record<number, boolean>>({});
  const [showAllGroups, setShowAllGroups] = useState<Record<string, boolean>>({});

  // TAB 2: Explore Targets
  const [exploreProgramId, setExploreProgramId] = useState<number | 'all'>('all');
  const [exploreCategory, setExploreCategory] = useState<PredictorCategory | 'all'>('all');
  const [exploreSearch, setExploreSearch] = useState('');
  const [expandedExploreIds, setExpandedExploreIds] = useState<Record<number, boolean>>({});
  const [sliderMarks, setSliderMarks] = useState(140);

  // TAB 3: My Guidance
  const [guidanceStep, setGuidanceStep] = useState(0);
  const [guidanceAnswers, setGuidanceAnswers] = useState<Record<string, string>>({});
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const liveParsedMarks = clampMarks(scoreMarksInput);
  const liveOverallRank = useMemo(
    () => (liveParsedMarks !== null ? calculateApproximateOverallRank(liveParsedMarks) : null),
    [liveParsedMarks]
  );
  const lookupProgram = useMemo(
    () => PREDICTOR_PROGRAMS.find((p) => p.id === lookupProgramId) ?? PREDICTOR_PROGRAMS[0],
    [lookupProgramId]
  );
  const canSubmitScore = liveParsedMarks !== null && scoreCategory !== '';

  const invalidateScoreResult = () => {
    if (submittedScore !== null) {
      setSubmittedScore(null);
      setInputsChangedAfterSubmit(true);
      setExpandedScoreIds({});
      setShowAllGroups({});
    }
  };

  const handleGetInsights = () => {
    if (liveParsedMarks === null || scoreCategory === '') return;
    setSubmittedScore({
      marks: liveParsedMarks,
      category: scoreCategory,
      programId: scoreProgramId,
    });
    setInputsChangedAfterSubmit(false);
    setExpandedScoreIds({});
    setShowAllGroups({});
  };

  // Compute Tab 1 results solely from the submitted snapshot
  const scoreEvaluation = useMemo(() => {
    if (!submittedScore) return null;
    if (submittedScore.category === 'PwD' || submittedScore.category === 'KM') {
      return { unsupported: true as const, category: submittedScore.category };
    }

    const cat = submittedScore.category as SupportedCategory;
    const rank = calculateApproximateOverallRank(submittedScore.marks);
    const list =
      submittedScore.programId === 'all'
        ? PREDICTOR_PROGRAMS
        : PREDICTOR_PROGRAMS.filter((p) => p.id === submittedScore.programId);

    const mapped = list.map((program) => ({
      program,
      targetMarks: program.targetMarks[cat],
      closingRank: program.closingRank[cat],
      standing: evaluateProgramStanding(submittedScore.marks, program.targetMarks[cat]),
    }));

    // Keep exact existing sorting order
    const orderWeight: Record<string, number> = {
      within: 0,
      borderline: 1,
      below: 2,
      none: 3,
    };
    mapped.sort((a, b) => {
      const weightA = orderWeight[a.standing.status] ?? 3;
      const weightB = orderWeight[b.standing.status] ?? 3;
      if (weightA !== weightB) return weightA - weightB;
      if (a.standing.status === 'below' && b.standing.status === 'below') {
        return (a.standing.diffFromLower ?? 0) - (b.standing.diffFromLower ?? 0);
      }
      return a.program.id - b.program.id;
    });

    const within = mapped.filter((m) => m.standing.status === 'within');
    const borderline = mapped.filter((m) => m.standing.status === 'borderline');
    const below = mapped.filter((m) => m.standing.status === 'below');

    return {
      unsupported: false as const,
      category: cat,
      marks: submittedScore.marks,
      rank,
      within,
      borderline,
      below,
      total: mapped.length,
    };
  }, [submittedScore]);

  // Tab 1 marks gap summary passed into Tab 3 rules (if Tab 1 was used)
  const tab1GapContext = useMemo(() => {
    if (!scoreEvaluation || scoreEvaluation.unsupported) return null;
    if (scoreEvaluation.within.length > 0) return 'has-within' as const;
    if (scoreEvaluation.borderline.length > 0) return 'has-borderline' as const;
    const minGap = scoreEvaluation.below.reduce<number | null>((acc, item) => {
      const diff = item.standing.diffFromLower ?? null;
      if (diff === null) return acc;
      return acc === null ? diff : Math.min(acc, diff);
    }, null);
    if (minGap !== null && minGap <= 15) return 'close-below' as const;
    return 'far-below' as const;
  }, [scoreEvaluation]);

  // Tab 2 Explore filtered list
  const exploreFilteredPrograms = useMemo(() => {
    const q = exploreSearch.trim().toLowerCase();
    return PREDICTOR_PROGRAMS.filter((p) => {
      if (exploreProgramId !== 'all' && p.id !== exploreProgramId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortCampus.toLowerCase().includes(q) ||
        p.degreeType.toLowerCase().includes(q)
      );
    });
  }, [exploreProgramId, exploreSearch]);

  const sliderRank = useMemo(
    () => calculateApproximateOverallRank(sliderMarks),
    [sliderMarks]
  );

  // Tab 3 deterministic fixed rules (max 3 short suggestions + 1 Start this week action)
  const guidanceResult = useMemo(() => {
    const suggestions: string[] = [];
    const { horizon, exam, hardest, trouble, mocks } = guidanceAnswers;

    if (horizon === '3') {
      suggestions.push(
        'With a short timeline, prioritise revision and regular mock tests over starting brand-new topics.'
      );
    } else if (horizon === '6') {
      suggestions.push(
        'Split the next six months between closing concept gaps early and increasing mock frequency later.'
      );
    } else if (horizon === '12' || horizon === '24') {
      suggestions.push(
        'Use the longer runway to build steady fundamentals first, then layer in timed practice gradually.'
      );
    }

    if (exam === 'neet-iat') {
      suggestions.push(
        'Since you prepare for NEET + IAT, give Maths some regular time so it does not stay untouched.'
      );
    } else if (exam === 'jee-iat') {
      suggestions.push(
        'For JEE + IAT/NEST, keep Biology in light regular rotation alongside your core subjects.'
      );
    } else if (exam === 'iat-only') {
      suggestions.push(
        'Focusing on IAT alone lets you balance all four subjects consistently without rushing.'
      );
    }

    if (trouble === 'Negative marking') {
      suggestions.push(
        'After each practice set, review why every wrong answer was attempted and separate guesses from slip-ups.'
      );
    } else if (trouble === 'Speed') {
      suggestions.push(
        'Practise picking easier questions first in timed blocks so tough ones do not drain the clock.'
      );
    } else if (trouble === 'Concepts') {
      suggestions.push(
        'Pause after mistakes to explain the underlying idea in plain words before jumping to more questions.'
      );
    } else if (trouble === 'Consistency') {
      suggestions.push(
        'Aim for smaller, repeatable daily study blocks rather than occasional long sessions.'
      );
    }

    if (suggestions.length < 3 && hardest && hardest !== 'Not sure') {
      suggestions.push(
        `Give ${hardest} a short, distraction-free slot early in the day while your focus is fresh.`
      );
    }

    if (suggestions.length < 3 && tab1GapContext) {
      if (tab1GapContext === 'has-within') {
        suggestions.push(
          'Your latest score already reaches target ranges — focus on accuracy and consistency to stay steady.'
        );
      } else if (tab1GapContext === 'has-borderline') {
        suggestions.push(
          'You are close to several target ranges — tightening small errors can make a meaningful difference.'
        );
      } else if (tab1GapContext === 'close-below') {
        suggestions.push(
          'Your gap to target is manageable — steady revision of weak areas can help close it gradually.'
        );
      } else {
        suggestions.push(
          'Treat your current score as a starting point and track gradual improvement across mocks.'
        );
      }
    }

    if (suggestions.length < 3) {
      suggestions.push(
        'Keep one short notebook of repeated mistakes and skim it before every practice test.'
      );
    }

    // One concrete "Start this week" action
    let startThisWeek =
      'Take one timed full-length or mixed-subject test this week and list your top three recurring mistakes.';
    if (mocks === 'not-yet') {
      startThisWeek =
        'Take one relaxed baseline mock this week just to see your starting score and time comfort.';
    } else if (trouble === 'Negative marking') {
      startThisWeek =
        'Review your last ten wrong answers this week and mark whether each was a concept gap or a careless guess.';
    } else if (exam === 'neet-iat') {
      startThisWeek =
        'Set aside two short sessions this week purely for basic Maths practice alongside your usual study.';
    } else if (hardest && hardest !== 'Not sure') {
      startThisWeek = `Spend three short sessions this week revising the ideas you find trickiest in ${hardest}.`;
    } else if (horizon === '3') {
      startThisWeek =
        'Pick one completed revision set this week and retake a timed mock to check what actually sticks.';
    }

    return {
      suggestions: suggestions.slice(0, 3),
      startThisWeek,
    };
  }, [guidanceAnswers, tab1GapContext]);

  const currentQuestion = GUIDANCE_QUESTIONS[guidanceStep];
  const isLastQuestion = guidanceStep === GUIDANCE_QUESTIONS.length - 1;

  const scoreGroupConfigs: {
    key: 'within' | 'borderline' | 'below';
    label: string;
    cardClass: string;
    badgeClass: string;
    items: {
      program: PredictorProgram;
      targetMarks: string;
      closingRank: string;
      standing: ProgramStanding;
    }[];
  }[] = scoreEvaluation && !scoreEvaluation.unsupported
    ? [
        {
          key: 'within',
          label: 'Within range',
          cardClass: 'bg-[#ECFDF5] border-[#B7EBCD]',
          badgeClass: 'bg-[#065F46] text-white',
          items: scoreEvaluation.within,
        },
        {
          key: 'borderline',
          label: 'Borderline',
          cardClass: 'bg-[#FFF7ED] border-[#FED7AA]',
          badgeClass: 'bg-[#9A3412] text-white',
          items: scoreEvaluation.borderline,
        },
        {
          key: 'below',
          label: 'Below target',
          cardClass: 'bg-[#F1F5F9] border-[#CBD5E1]',
          badgeClass: 'bg-[#334155] text-white',
          items: scoreEvaluation.below,
        },
      ]
    : [];

  const creatorIiserStrip = (
    <div className="inline-flex flex-nowrap items-center justify-between sm:justify-start gap-2 sm:gap-3 rounded-full bg-white/88 backdrop-blur-xl border border-white/95 shadow-[0_8px_22px_-12px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] p-1.5 pr-2 sm:pr-2.5 w-full sm:w-auto max-w-full">
      <div className="inline-flex items-center gap-2 min-w-0 shrink-0">
        <div className="w-[34px] h-[34px] sm:w-10 sm:h-10 rounded-full overflow-hidden ring-[1.5px] sm:ring-2 ring-white bg-zinc-200 shrink-0 shadow-[0_3px_10px_rgba(15,23,42,0.16)]">
          {!avatarError ? (
            <img
              src={CHANNEL.mentorAvatarUrl}
              alt={CHANNEL.creatorName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarError(true)}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold text-[#0F171E]">
              AJ
            </span>
          )}
        </div>
        <span className="hidden min-[430px]:inline text-xs sm:text-[13px] font-semibold text-[#0F171E] whitespace-nowrap leading-none">
          {CHANNEL.creatorName}
        </span>
      </div>

      <span aria-hidden="true" className="h-5 w-px bg-zinc-300/80 shrink-0" />

      <div
        className="flex flex-nowrap items-center -space-x-2 sm:-space-x-2.5 py-0.5 pr-0.5"
        aria-label="All 7 IISER institutes"
      >
        {IISER_INSTITUTES.map((inst, idx) => (
          <IiserLogoChip
            key={inst.id}
            institute={inst}
            zIndex={IISER_INSTITUTES.length - idx}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen bg-[#F4F5F7] text-[#0F171E] pb-14 sm:pb-24 overflow-x-clip">
      {/* Subtle soft ambient wash so the frosted glassmorphic navbar blurs light tone smoothly */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[360px] -z-0 bg-[radial-gradient(ellipse_60%_55%_at_18%_0%,rgba(219,234,254,0.65),transparent_70%),radial-gradient(ellipse_55%_50%_at_85%_8%,rgba(224,231,255,0.5),transparent_72%)]"
      />
      <div className="relative z-10 w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-10 flex flex-col gap-4 sm:block sm:space-y-8">
        {/* Short Header */}
        <header className="order-1 space-y-2.5 sm:space-y-3">
          {/* Desktop / Tablet top bar (hidden on mobile — trust strip moves below active tool) */}
          <div className="hidden sm:flex flex-row items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className="hidden lg:inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-[#0F171E] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Home</span>
            </button>
            {creatorIiserStrip}
          </div>

          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 sm:gap-6">
            <div className="space-y-1 sm:space-y-1.5">
              <h1 className="font-display text-[21px] sm:text-4xl font-bold tracking-[-0.03em] text-[#0F171E] leading-tight">
                IAT 2027 Marks &amp; Rank Predictor
              </h1>
              <p className="hidden sm:block text-sm sm:text-[15px] text-zinc-600 max-w-xl leading-relaxed">
                Check your score, explore category targets, or get simple study suggestions.
              </p>
            </div>

            <div className="hidden md:flex shrink-0 w-52 lg:w-60 aspect-[3/2] items-center justify-center">
              <img
                src="/assets/aistudio/Cheering_Graduate_with_Diploma__1__5dff88d1.png"
                alt="Cheering graduate holding a diploma"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(15,23,42,0.12)]"
              />
            </div>
          </div>

          {/* Mobile (< 640px): Compact single row of 3 tabs + wrapped College Decider CTA */}
          <div aria-label="Rank predictor sections" className="sm:hidden space-y-2 pt-0.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'score', label: 'Check Score' },
                  { id: 'explore', label: 'Explore' },
                  { id: 'guidance', label: 'Guidance' },
                ] as { id: TabId; label: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[42px] px-2 py-2 rounded-full text-[12.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F171E] text-white shadow-sm'
                        : 'bg-white text-zinc-700 border border-[#DFE3E8]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => onNavigatePage('college-decider')}
              aria-label="Open College Decider"
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#065F46] hover:bg-[#044E3A] text-white border border-[#047857] shadow-[0_6px_16px_-6px_rgba(6,95,70,0.45)] text-[12.5px] font-bold whitespace-nowrap transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Open College Decider</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
            {showRoadmapBtn && (
              <button
                type="button"
                onClick={() => onNavigatePage('roadmap-generator')}
                aria-label="Open 2027 Roadmap Generator"
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 shadow-sm text-[12.5px] font-bold whitespace-nowrap transition-all cursor-pointer mt-1.5"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>IAT 2027 Roadmap Generator</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Desktop / Tablet: Original inline Pill-Shaped Tabs + College Decider CTA */}
          <div
            aria-label="Rank predictor sections"
            className="hidden sm:flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 pb-1 px-0.5"
          >
            <button
              type="button"
              aria-pressed={activeTab === 'score'}
              onClick={() => setActiveTab('score')}
              className={`px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'score'
                  ? 'bg-[#0F171E] text-white'
                  : 'bg-white text-zinc-700 border border-[#DFE3E8] hover:border-zinc-400'
              }`}
            >
              Check My Score
            </button>

            <button
              type="button"
              onClick={() => onNavigatePage('college-decider')}
              aria-label="Open College Decider"
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full bg-[#065F46] hover:bg-[#044E3A] text-white border border-[#047857] ring-2 ring-emerald-500/35 shadow-[0_6px_18px_-4px_rgba(6,95,70,0.48)] text-sm font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>College Decider</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>

            {showRoadmapBtn && (
              <button
                type="button"
                onClick={() => onNavigatePage('roadmap-generator')}
                aria-label="Open 2027 Roadmap Generator"
                className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700 shadow-sm text-sm font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Roadmap Generator</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}

            {(
              [
                { id: 'explore', label: 'Explore Targets' },
                { id: 'guidance', label: 'My Guidance' },
              ] as { id: TabId; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F171E] text-white'
                      : 'bg-white text-zinc-700 border border-[#DFE3E8] hover:border-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {/* TAB 1: Two Separate Features (Left: Target Marks & Closing Rank | Right: Marks to Rank) */}
        {activeTab === 'score' && (
          <div role="tabpanel" className="order-2 space-y-3.5 sm:space-y-6">
            {/* Left & Right Feature Switcher Buttons (compact 2-col toggle on mobile) */}
            <div
              role="group"
              aria-label="Choose predictor tool"
              className="grid grid-cols-2 gap-2 sm:gap-3"
            >
              <button
                type="button"
                aria-pressed={scoreMode === 'target'}
                onClick={() => setScoreMode('target')}
                className={`group text-left rounded-2xl sm:rounded-[24px] p-2.5 sm:p-5 border transition-all cursor-pointer flex items-center sm:items-start gap-2 sm:gap-3.5 min-h-[54px] sm:min-h-0 ${
                  scoreMode === 'target'
                    ? 'bg-[#0F171E] border-[#0F171E] text-white shadow-[0_14px_30px_-18px_rgba(15,23,30,0.65)]'
                    : 'bg-white border-[#E5E7EB] text-[#0F171E] hover:border-zinc-400'
                }`}
              >
                <span
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    scoreMode === 'target'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F4F5F7] text-[#0F171E] group-hover:bg-zinc-200'
                  }`}
                >
                  <Target className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <span className="sm:hidden font-display text-[12px] font-bold block leading-tight">
                    Required Marks &amp; Rank
                  </span>
                  <span className="hidden sm:block font-display text-[15px] font-bold leading-snug">
                    Required Marks &amp; Closing Rank
                  </span>
                  <span
                    className={`hidden sm:block text-xs leading-relaxed ${
                      scoreMode === 'target' ? 'text-zinc-300' : 'text-zinc-500'
                    }`}
                  >
                    Select category &amp; programme only
                  </span>
                </div>
              </button>

              <button
                type="button"
                aria-pressed={scoreMode === 'marks'}
                onClick={() => setScoreMode('marks')}
                className={`group text-left rounded-2xl sm:rounded-[24px] p-2.5 sm:p-5 border transition-all cursor-pointer flex items-center sm:items-start gap-2 sm:gap-3.5 min-h-[54px] sm:min-h-0 ${
                  scoreMode === 'marks'
                    ? 'bg-[#0F171E] border-[#0F171E] text-white shadow-[0_14px_30px_-18px_rgba(15,23,30,0.65)]'
                    : 'bg-white border-[#E5E7EB] text-[#0F171E] hover:border-zinc-400'
                }`}
              >
                <span
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    scoreMode === 'marks'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F4F5F7] text-[#0F171E] group-hover:bg-zinc-200'
                  }`}
                >
                  <Calculator className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <span className="sm:hidden font-display text-[12px] font-bold block leading-tight">
                    Marks to Rank
                  </span>
                  <span className="hidden sm:block font-display text-[15px] font-bold leading-snug">
                    Marks to Rank
                  </span>
                  <span
                    className={`hidden sm:block text-xs leading-relaxed ${
                      scoreMode === 'marks' ? 'text-zinc-300' : 'text-zinc-500'
                    }`}
                  >
                    See your estimated rank at any marks
                  </span>
                </div>
              </button>
            </div>

            {/* LEFT FEATURE: Category + Programme Only -> VERY BIG Target Marks & Closing Rank */}
            {scoreMode === 'target' && (
              <div className="space-y-3.5 sm:space-y-5">
                <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-3.5 sm:p-7 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] space-y-3 sm:space-y-4">
                  <div className="grid grid-cols-[minmax(108px,0.75fr)_1.25fr] sm:grid-cols-2 gap-2.5 sm:gap-4">
                    <div className="space-y-1 sm:space-y-1.5 min-w-0">
                      <label
                        htmlFor="lookup-category"
                        className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                      >
                        Category
                      </label>
                      <div className="relative">
                        <select
                          id="lookup-category"
                          value={lookupCategory}
                          onChange={(e) => {
                            setLookupCategory(e.target.value as PredictorCategory);
                            setShowLookupPastYears(false);
                          }}
                          className="w-full min-h-[44px] sm:min-h-[48px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-[15px] font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white transition-colors cursor-pointer"
                        >
                          {PREDICTOR_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 sm:space-y-1.5 min-w-0">
                      <label
                        htmlFor="lookup-programme"
                        className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                      >
                        Programme
                      </label>
                      <div className="relative">
                        <select
                          id="lookup-programme"
                          value={lookupProgramId}
                          onChange={(e) => {
                            setLookupProgramId(parseInt(e.target.value, 10));
                            setShowLookupPastYears(false);
                          }}
                          className="w-full min-h-[44px] sm:min-h-[48px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-[15px] font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white transition-colors cursor-pointer truncate"
                        >
                          {PREDICTOR_PROGRAMS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {lookupCategory === 'PwD' || lookupCategory === 'KM' ? (
                  <UnsupportedCategoryCard category={lookupCategory} />
                ) : (
                  (() => {
                    const cat = lookupCategory as SupportedCategory;
                    const targetMarks = lookupProgram.targetMarks[cat];
                    const closingRank = lookupProgram.closingRank[cat];
                    const wideRange = hasAsterisk(closingRank);

                    return (
                      <section className="bg-white rounded-[24px] sm:rounded-[32px] border border-[#E5E7EB] p-4 sm:p-9 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.16)] space-y-4 sm:space-y-6">
                        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
                          <div className="space-y-0.5 sm:space-y-1 min-w-0">
                            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                              {lookupProgram.shortCampus} · {lookupProgram.degreeType}
                            </span>
                            <h2 className="font-display text-[17px] sm:text-2xl font-bold text-[#0F171E] leading-snug">
                              {lookupProgram.name}
                            </h2>
                          </div>
                          <span className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] sm:text-xs font-bold shrink-0">
                            {cat}
                          </span>
                        </div>

                        {/* VERY BIG Hero Numbers: side-by-side 2-col on mobile as well as desktop */}
                        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
                          <div className="rounded-[18px] sm:rounded-[26px] bg-[#F4F5F7] border border-[#E5E7EB] p-3.5 sm:p-7 flex flex-col justify-between gap-1.5 sm:gap-3 min-w-0">
                            <span className="text-[10.5px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500 leading-tight">
                              <span className="sm:hidden">Marks Req. ({cat})</span>
                              <span className="hidden sm:inline">2027 Marks Required ({cat})</span>
                            </span>
                            <div className="font-display text-[clamp(1.9rem,8vw,4.5rem)] sm:text-[clamp(2.75rem,7vw,4.5rem)] font-bold tracking-[-0.04em] leading-[1.02] text-[#0F171E] tabular-nums break-words">
                              {displayValue(targetMarks)}
                            </div>
                            <span className="text-[11px] sm:text-sm font-medium text-zinc-600">
                              out of 240
                            </span>
                          </div>

                          <div className="rounded-[18px] sm:rounded-[26px] bg-[#F4F5F7] border border-[#E5E7EB] p-3.5 sm:p-7 flex flex-col justify-between gap-1.5 sm:gap-3 min-w-0">
                            <span className="text-[10.5px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500 leading-tight">
                              <span className="sm:hidden">Est. Closing Rank</span>
                              <span className="hidden sm:inline">2027 Est. Closing Rank</span>
                            </span>
                            <div className="font-display text-[clamp(1.45rem,6.2vw,3.75rem)] sm:text-[clamp(2.2rem,5.4vw,3.75rem)] font-bold tracking-[-0.035em] leading-[1.05] text-[#0F171E] tabular-nums break-words">
                              {formatClosingRank(closingRank)}
                            </div>
                            <span className="text-[11px] sm:text-sm font-medium text-zinc-600 leading-tight">
                              Overall CRL{wideRange ? ' · * wide' : ''}
                            </span>
                          </div>
                        </div>

                        {/* Optional collapsible past-year records */}
                        <div className="pt-2 border-t border-[#ECEEF1] space-y-2.5 sm:space-y-3">
                          <button
                            type="button"
                            aria-expanded={showLookupPastYears}
                            onClick={() => setShowLookupPastYears((prev) => !prev)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 hover:text-[#0F171E] transition-colors cursor-pointer"
                          >
                            <span>
                              {showLookupPastYears ? 'Hide past-year data' : 'View past-year data'}
                            </span>
                            {showLookupPastYears ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>

                          {showLookupPastYears && (
                            <div className="space-y-2 pt-1">
                              <PastYearRows program={lookupProgram} category={cat} />
                              {cat === 'General' && (
                                <p className="text-[11px] text-zinc-500">
                                  2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pt-2 border-t border-[#ECEEF1]">
                          <p className="text-xs text-zinc-500">
                            Want to check what rank a specific mark could get?
                          </p>
                          <button
                            type="button"
                            onClick={() => setScoreMode('marks')}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-full bg-white border border-[#D4D8DF] hover:border-[#0F171E] text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer shrink-0"
                          >
                            <span>Open Marks to Rank</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </section>
                    );
                  })()
                )}

                <DisclaimerLine />
              </div>
            )}

            {/* RIGHT FEATURE: Marks to Rank (Separate Tool + Optional Programme Check) */}
            {scoreMode === 'marks' && (
              <div className="space-y-4 sm:space-y-6">
                {/* Primary Marks -> Rank Estimator Card */}
                <section className="bg-white rounded-[24px] sm:rounded-[32px] border border-[#E5E7EB] p-4 sm:p-9 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.16)] space-y-4 sm:space-y-6">
                  <div className="space-y-0.5 sm:space-y-1">
                    <h2 className="font-display text-base sm:text-xl font-bold text-[#0F171E]">
                      Marks to Rank
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-500">
                      Enter the marks you are targeting (0–240) to see the estimated overall rank (CRL).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3 sm:gap-4 items-center">
                    <div className="space-y-1 sm:space-y-1.5">
                      <label
                        htmlFor="tab1-marks"
                        className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                      >
                        Target marks (0–240)
                      </label>
                      <input
                        id="tab1-marks"
                        type="number"
                        min={0}
                        max={240}
                        step={0.5}
                        value={scoreMarksInput}
                        onChange={(e) => {
                          setScoreMarksInput(e.target.value);
                          invalidateScoreResult();
                        }}
                        placeholder="e.g. 145"
                        className="w-full min-h-[46px] sm:min-h-[52px] rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 sm:px-4 text-lg sm:text-xl font-bold text-[#0F171E] placeholder-zinc-400 tabular-nums focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5 sm:space-y-2 sm:pt-5">
                      <input
                        type="range"
                        min={0}
                        max={240}
                        step={1}
                        value={liveParsedMarks ?? 0}
                        onChange={(e) => {
                          setScoreMarksInput(e.target.value);
                          invalidateScoreResult();
                        }}
                        aria-label="Adjust target marks"
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500 tabular-nums">
                        <span>0</span>
                        <span>60</span>
                        <span>120</span>
                        <span>180</span>
                        <span>240</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[18px] sm:rounded-[26px] bg-[#F4F5F7] border border-[#E5E7EB] p-4 sm:p-8 text-center space-y-1.5 sm:space-y-2">
                    {liveOverallRank && liveParsedMarks !== null ? (
                      <>
                        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500 block">
                          Estimated Overall Rank (CRL)
                        </span>
                        <div className="font-display text-[clamp(2rem,9vw,4.25rem)] sm:text-[clamp(2.5rem,6.5vw,4.25rem)] font-bold tracking-[-0.04em] leading-[1.05] text-[#0F171E] tabular-nums break-words">
                          {liveOverallRank.estimateText}
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-600 pt-0.5 sm:pt-1">
                          At <strong className="text-[#0F171E] tabular-nums">{liveParsedMarks} / 240</strong> marks. This is an{' '}
                          <strong className="text-[#0F171E]">overall rank (CRL)</strong>, not a category rank.
                        </p>
                      </>
                    ) : (
                      <p className="text-xs sm:text-sm font-medium text-zinc-500 py-2.5 sm:py-4">
                        Type your target marks above or drag the slider to see the estimated rank.
                      </p>
                    )}
                  </div>
                </section>

                {/* Optional: Match those marks against programmes */}
                <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-7 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] space-y-3.5 sm:space-y-5">
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="font-display text-[15px] sm:text-lg font-bold text-[#0F171E]">
                      Compare this mark with programmes
                    </h3>
                    <p className="text-xs sm:text-sm text-zinc-500">
                      Optional: choose your category to check which programmes are within range, borderline, or below target.
                    </p>
                  </div>

                  <div className="grid grid-cols-[minmax(108px,0.75fr)_1.25fr] sm:grid-cols-2 gap-2.5 sm:gap-4">
                    <div className="space-y-1 sm:space-y-1.5 min-w-0">
                      <label
                        htmlFor="tab1-category"
                        className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                      >
                        Category
                      </label>
                      <div className="relative">
                        <select
                          id="tab1-category"
                          value={scoreCategory}
                          onChange={(e) => {
                            setScoreCategory(e.target.value as PredictorCategory | '');
                            invalidateScoreResult();
                          }}
                          className="w-full min-h-[44px] sm:min-h-[46px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-sm font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white transition-colors cursor-pointer"
                        >
                          <option value="">Select</option>
                          {PREDICTOR_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 sm:space-y-1.5 min-w-0">
                      <label
                        htmlFor="tab1-programme"
                        className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                      >
                        Programme
                      </label>
                      <div className="relative">
                        <select
                          id="tab1-programme"
                          value={scoreProgramId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setScoreProgramId(val === 'all' ? 'all' : parseInt(val, 10));
                            invalidateScoreResult();
                          }}
                          className="w-full min-h-[44px] sm:min-h-[46px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-sm font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white transition-colors cursor-pointer truncate"
                        >
                          <option value="all">All programmes</option>
                          {PREDICTOR_PROGRAMS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={!canSubmitScore}
                      onClick={handleGetInsights}
                      className="w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-full bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-200 disabled:text-zinc-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      Get my insights
                    </button>
                    {inputsChangedAfterSubmit && (
                      <p className="text-xs font-medium text-zinc-600">
                        Inputs changed — click Get my insights again to refresh results.
                      </p>
                    )}
                  </div>
                </section>

                {/* Programme Match Results (Shown only after clicking "Get my insights") */}
                {scoreEvaluation && scoreEvaluation.unsupported && (
                  <UnsupportedCategoryCard category={scoreEvaluation.category} />
                )}

                {scoreEvaluation && !scoreEvaluation.unsupported && (
                  <div className="space-y-6">
                    <section className="bg-white rounded-[24px] border border-[#E5E7EB] px-5 py-4 sm:px-6 sm:py-5">
                      <p className="text-sm sm:text-[15px] text-zinc-800 leading-relaxed">
                        {scoreEvaluation.total === 1 ? (
                          <>
                            For the selected programme ({scoreEvaluation.category}) at{' '}
                            <strong className="tabular-nums">{scoreEvaluation.marks} / 240</strong>,{' '}
                            {scoreEvaluation.within.length === 1
                              ? 'it is within range.'
                              : scoreEvaluation.borderline.length === 1
                                ? 'it is borderline.'
                                : 'it is below target.'}
                          </>
                        ) : (
                          <>
                            Across {scoreEvaluation.total} programmes ({scoreEvaluation.category}) at{' '}
                            <strong className="tabular-nums">{scoreEvaluation.marks} / 240</strong>,{' '}
                            <strong>{scoreEvaluation.within.length}</strong>{' '}
                            {scoreEvaluation.within.length === 1 ? 'is' : 'are'} within range,{' '}
                            <strong>{scoreEvaluation.borderline.length}</strong>{' '}
                            {scoreEvaluation.borderline.length === 1 ? 'is' : 'are'} borderline, and{' '}
                            <strong>{scoreEvaluation.below.length}</strong>{' '}
                            {scoreEvaluation.below.length === 1 ? 'is' : 'are'} below target.
                          </>
                        )}
                      </p>
                    </section>

                    <div className="space-y-5">
                      {scoreGroupConfigs.map((group) => {
                        if (group.items.length === 0) return null;
                        const showingAll = Boolean(showAllGroups[group.key]);
                        const visibleItems = showingAll ? group.items : group.items.slice(0, 3);
                        const hiddenCount = group.items.length - visibleItems.length;

                        return (
                          <section key={group.key} className="space-y-3">
                            <div className="flex items-center justify-between gap-2 px-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-3 py-1 rounded-full text-xs font-semibold ${group.badgeClass}`}
                                >
                                  {group.label}
                                </span>
                                <span className="text-xs font-medium text-zinc-500 tabular-nums">
                                  {group.items.length}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2 sm:space-y-2.5">
                              {visibleItems.map(({ program, targetMarks, closingRank, standing }) => {
                                const isExpanded = Boolean(expandedScoreIds[program.id]);
                                const gapText =
                                  standing.status === 'below'
                                    ? standing.label
                                    : standing.status === 'borderline'
                                      ? 'Borderline'
                                      : 'Within range';

                                return (
                                  <div
                                    key={program.id}
                                    className={`rounded-[18px] sm:rounded-[22px] border transition-colors overflow-hidden ${group.cardClass}`}
                                  >
                                    <button
                                      type="button"
                                      aria-expanded={isExpanded}
                                      onClick={() =>
                                        setExpandedScoreIds((prev) => ({
                                          ...prev,
                                          [program.id]: !prev[program.id],
                                        }))
                                      }
                                      className="w-full p-3.5 sm:p-5 flex items-center justify-between gap-2.5 sm:gap-3 text-left cursor-pointer"
                                    >
                                      <div className="min-w-0 space-y-0.5 sm:space-y-1">
                                        <h3 className="font-display text-[14px] sm:text-base font-bold text-[#0F171E] leading-snug">
                                          {program.name}
                                        </h3>
                                        <p className="text-[11.5px] sm:text-xs text-zinc-700 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                          <span>
                                            Target: <strong className="tabular-nums">{displayValue(targetMarks)}</strong> / 240
                                          </span>
                                          <span aria-hidden="true" className="text-zinc-400">·</span>
                                          <span className="font-medium">{gapText}</span>
                                        </p>
                                      </div>
                                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/80 flex items-center justify-center text-zinc-700 shrink-0">
                                        {isExpanded ? (
                                          <ChevronUp className="w-4 h-4" aria-hidden="true" />
                                        ) : (
                                          <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                        )}
                                      </span>
                                    </button>

                                    {isExpanded && (
                                      <div className="bg-white/95 border-t border-black/[0.06] px-3.5 py-3.5 sm:px-5 sm:py-4 space-y-2.5 sm:space-y-3">
                                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                                          <span className="text-[11px] sm:text-xs font-medium text-zinc-500">
                                            2027 Est. Closing Rank · Overall CRL ({scoreEvaluation.category})
                                          </span>
                                          <span className="text-sm font-bold text-[#0F171E] tabular-nums">
                                            {formatClosingRank(closingRank)}
                                          </span>
                                        </div>
                                        {hasAsterisk(closingRank) && (
                                          <p className="text-[11px] text-zinc-500">
                                            * Wider estimated range from source data.
                                          </p>
                                        )}
                                        <PastYearRows
                                          program={program}
                                          category={scoreEvaluation.category}
                                        />
                                        {scoreEvaluation.category === 'General' && (
                                          <p className="text-[11px] text-zinc-500">
                                            2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them directly.
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {group.items.length > 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setShowAllGroups((prev) => ({
                                    ...prev,
                                    [group.key]: !prev[group.key],
                                  }))
                                }
                                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 min-h-[42px] sm:min-h-0 rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-xs font-semibold text-zinc-800 cursor-pointer transition-colors"
                              >
                                {showingAll ? 'Show less' : `Show more (${hiddenCount})`}
                              </button>
                            )}
                          </section>
                        );
                      })}
                    </div>

                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab('guidance')}
                        className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-black text-white text-sm font-semibold transition-colors cursor-pointer"
                      >
                        <span>Get suggestions</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <DisclaimerLine />
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Explore Targets */}
        {activeTab === 'explore' && (
          <div role="tabpanel" className="order-2 space-y-4 sm:space-y-6">
            {/* Filters */}
            <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-3.5 sm:p-7 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] space-y-3 sm:space-y-4">
              <div className="grid grid-cols-[1.25fr_minmax(108px,0.75fr)] sm:grid-cols-2 gap-2.5 sm:gap-4">
                <div className="space-y-1 sm:space-y-1.5 min-w-0">
                  <label
                    htmlFor="explore-programme"
                    className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                  >
                    Programme
                  </label>
                  <div className="relative">
                    <select
                      id="explore-programme"
                      value={exploreProgramId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setExploreProgramId(val === 'all' ? 'all' : parseInt(val, 10));
                        setExpandedExploreIds({});
                      }}
                      className="w-full min-h-[44px] sm:min-h-[46px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-sm font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white cursor-pointer truncate"
                    >
                      <option value="all">All programmes</option>
                      {PREDICTOR_PROGRAMS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="space-y-1 sm:space-y-1.5 min-w-0">
                  <label
                    htmlFor="explore-category"
                    className="block text-[11px] sm:text-xs font-semibold text-zinc-700"
                  >
                    Category
                  </label>
                  <div className="relative">
                    <select
                      id="explore-category"
                      value={exploreCategory}
                      onChange={(e) => {
                        setExploreCategory(e.target.value as PredictorCategory | 'all');
                        setExpandedExploreIds({});
                      }}
                      className="w-full min-h-[44px] sm:min-h-[46px] appearance-none rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 sm:px-4 pr-8 sm:pr-10 text-[13px] sm:text-sm font-semibold text-[#0F171E] focus:outline-none focus:border-blue-600 focus:bg-white cursor-pointer"
                    >
                      <option value="all">All</option>
                      {PREDICTOR_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-zinc-500 pointer-events-none absolute right-2.5 sm:right-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              {exploreProgramId === 'all' && exploreCategory !== 'PwD' && exploreCategory !== 'KM' && (
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-zinc-400 pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={exploreSearch}
                    onChange={(e) => setExploreSearch(e.target.value)}
                    placeholder="Search campus or programme..."
                    aria-label="Search campus or programme"
                    className="w-full min-h-[44px] rounded-full bg-[#F4F5F7] border border-[#E2E5EA] pl-10 pr-4 text-sm text-[#0F171E] placeholder-zinc-400 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
                  />
                </div>
              )}
            </section>

            {/* PwD / KM handling */}
            {exploreCategory === 'PwD' || exploreCategory === 'KM' ? (
              <UnsupportedCategoryCard category={exploreCategory} />
            ) : exploreProgramId !== 'all' && exploreCategory !== 'all' ? (
              /* VIEW 1: One programme + one category */
              (() => {
                const prog = PREDICTOR_PROGRAMS.find((p) => p.id === exploreProgramId);
                if (!prog) return null;
                const cat = exploreCategory as SupportedCategory;
                return (
                  <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-8 space-y-4 sm:space-y-5">
                    <div className="space-y-0.5 sm:space-y-1">
                      <span className="text-[11px] sm:text-xs font-medium text-zinc-500">
                        {prog.shortCampus} · {cat}
                      </span>
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-[#0F171E] leading-snug">
                        {prog.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                      <div className="rounded-2xl bg-[#F4F5F7] p-3.5 sm:p-4 space-y-0.5 sm:space-y-1 min-w-0">
                        <span className="text-[11px] sm:text-xs font-medium text-zinc-500 block leading-tight">
                          Target marks ({cat})
                        </span>
                        <span className="font-display text-2xl sm:text-3xl font-bold text-[#0F171E] tabular-nums block">
                          {displayValue(prog.targetMarks[cat])}
                        </span>
                        <span className="text-[11px] sm:text-xs text-zinc-500">out of 240</span>
                      </div>

                      <div className="rounded-2xl bg-[#F4F5F7] p-3.5 sm:p-4 space-y-0.5 sm:space-y-1 min-w-0">
                        <span className="text-[11px] sm:text-xs font-medium text-zinc-500 block leading-tight">
                          Est. closing rank
                        </span>
                        <span className="font-display text-xl sm:text-3xl font-bold text-[#0F171E] tabular-nums block break-words">
                          {formatClosingRank(prog.closingRank[cat])}
                        </span>
                        <span className="text-[11px] sm:text-xs text-zinc-500 leading-tight block">
                          {hasAsterisk(prog.closingRank[cat])
                            ? 'Overall CRL (* wide)'
                            : 'Overall CRL'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 sm:pt-4 border-t border-[#ECEEF1] space-y-2 sm:space-y-2.5">
                      <h3 className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        Past years
                      </h3>
                      <PastYearRows program={prog} category={cat} />
                      {cat === 'General' && (
                        <p className="text-[11px] sm:text-xs text-zinc-500">
                          2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                        </p>
                      )}
                    </div>
                  </section>
                );
              })()
            ) : exploreProgramId !== 'all' && exploreCategory === 'all' ? (
              /* VIEW 2: One programme + all categories (side by side on desktop, stacked rows on mobile) */
              (() => {
                const prog = PREDICTOR_PROGRAMS.find((p) => p.id === exploreProgramId);
                if (!prog) return null;
                return (
                  <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-8 space-y-4 sm:space-y-5">
                    <div className="space-y-0.5 sm:space-y-1">
                      <span className="text-[11px] sm:text-xs font-medium text-zinc-500">
                        {prog.shortCampus} · Category comparison
                      </span>
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-[#0F171E] leading-snug">
                        {prog.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-5 gap-2 sm:gap-3">
                      {SUPPORTED_CATEGORIES.map((cat) => (
                        <div
                          key={cat}
                          className="rounded-xl sm:rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] p-3 sm:p-4 flex md:flex-col justify-between gap-2"
                        >
                          <div className="space-y-0.5 sm:space-y-1">
                            <span className="text-xs font-bold text-[#0F171E] block">{cat}</span>
                            <span className="text-[10.5px] sm:text-[11px] text-zinc-500 block">
                              2027 target marks
                            </span>
                            <span className="font-display text-lg sm:text-xl font-bold text-[#0F171E] tabular-nums block">
                              {displayValue(prog.targetMarks[cat])}
                            </span>
                          </div>
                          <div className="text-right md:text-left md:pt-2 md:border-t md:border-[#DFE3E8] space-y-0.5">
                            <span className="text-[11px] text-zinc-500 block">
                              2027 Overall CRL
                            </span>
                            <span className="text-sm font-semibold text-zinc-800 tabular-nums block">
                              {formatClosingRank(prog.closingRank[cat])}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-zinc-500">
                      PwD and Kashmiri Migrant (KM): No reliable estimate for this category yet.
                    </p>

                    <div className="pt-4 border-t border-[#ECEEF1] space-y-2.5">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                        Past years (General only — other categories not available)
                      </h3>
                      <PastYearRows program={prog} category="General" />
                      <p className="text-xs text-zinc-500">
                        2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                      </p>
                    </div>
                  </section>
                );
              })()
            ) : exploreCategory !== 'all' ? (
              /* VIEW 3: All programmes + one category (compact searchable list) */
              <section className="space-y-2.5">
                {exploreFilteredPrograms.length === 0 ? (
                  <div className="bg-white rounded-[24px] border border-[#E5E7EB] p-8 text-center text-sm text-zinc-500">
                    No matching programmes found.
                  </div>
                ) : (
                  exploreFilteredPrograms.map((prog) => {
                    const cat = exploreCategory as SupportedCategory;
                    const expanded = Boolean(expandedExploreIds[prog.id]);
                    return (
                      <div
                        key={prog.id}
                        className="bg-white rounded-[22px] border border-[#E5E7EB] overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setExpandedExploreIds((prev) => ({
                              ...prev,
                              [prog.id]: !prev[prog.id],
                            }))
                          }
                          className="w-full px-3.5 py-3 sm:px-5 sm:py-4 flex items-center justify-between gap-3 sm:gap-4 text-left cursor-pointer hover:bg-[#FAFAFB] transition-colors"
                        >
                          <div className="min-w-0">
                            <h3 className="font-display text-[14px] sm:text-[15px] font-bold text-[#0F171E] truncate">
                              {prog.name}
                            </h3>
                            <p className="text-[11px] sm:text-xs text-zinc-500 mt-0.5 tabular-nums">
                              2027 Overall CRL: {formatClosingRank(prog.closingRank[cat])}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                            <div className="text-right">
                              <span className="text-sm sm:text-base font-bold text-[#0F171E] tabular-nums block">
                                {displayValue(prog.targetMarks[cat])}
                              </span>
                              <span className="text-[10.5px] sm:text-[11px] text-zinc-500">marks ({cat})</span>
                            </div>
                            {expanded ? (
                              <ChevronUp className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-zinc-500" aria-hidden="true" />
                            )}
                          </div>
                        </button>
                        {expanded && (
                          <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-t border-[#ECEEF1] bg-[#FAFAFB] space-y-2 sm:space-y-2.5">
                            <PastYearRows program={prog} category={cat} />
                            {cat === 'General' && (
                              <p className="text-[11px] text-zinc-500">
                                2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </section>
            ) : (
              /* VIEW 4: All programmes + all categories (expand each programme to see its categories) */
              <section className="space-y-2 sm:space-y-2.5">
                {exploreFilteredPrograms.length === 0 ? (
                  <div className="bg-white rounded-[22px] sm:rounded-[24px] border border-[#E5E7EB] p-6 sm:p-8 text-center text-sm text-zinc-500">
                    No matching programmes found.
                  </div>
                ) : (
                  exploreFilteredPrograms.map((prog) => {
                    const expanded = Boolean(expandedExploreIds[prog.id]);
                    return (
                      <div
                        key={prog.id}
                        className="bg-white rounded-[18px] sm:rounded-[22px] border border-[#E5E7EB] overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setExpandedExploreIds((prev) => ({
                              ...prev,
                              [prog.id]: !prev[prog.id],
                            }))
                          }
                          className="w-full px-3.5 py-3 sm:px-5 sm:py-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FAFAFB] transition-colors"
                        >
                          <div className="min-w-0">
                            <h3 className="font-display text-[14px] sm:text-base font-bold text-[#0F171E] truncate">
                              {prog.name}
                            </h3>
                            <p className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">
                              {expanded ? 'Hide category targets' : 'Tap to view all categories'}
                            </p>
                          </div>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                        {expanded && (
                          <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-t border-[#ECEEF1] bg-[#FAFAFB] space-y-2.5 sm:space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-2.5">
                              {SUPPORTED_CATEGORIES.map((cat) => (
                                <div
                                  key={cat}
                                  className="rounded-xl sm:rounded-2xl bg-white border border-[#E5E7EB] p-2.5 sm:p-3 flex sm:flex-col justify-between gap-1.5"
                                >
                                  <div>
                                    <span className="text-xs font-bold text-[#0F171E] block">
                                      {cat}
                                    </span>
                                    <span className="text-sm font-bold text-[#0F171E] tabular-nums block mt-0.5">
                                      {displayValue(prog.targetMarks[cat])} marks
                                    </span>
                                  </div>
                                  <div className="text-right sm:text-left">
                                    <span className="text-[10.5px] sm:text-[11px] text-zinc-500 block">
                                      2027 Overall CRL
                                    </span>
                                    <span className="text-xs font-semibold text-zinc-800 tabular-nums">
                                      {formatClosingRank(prog.closingRank[cat])}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <p className="text-[11px] text-zinc-500">
                              PwD &amp; KM: No reliable estimate yet. Past-year category ranks (2024–25) and 2026 Overall CRL are available for General only.
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </section>
            )}

            {/* Small Marks to Rank Slider */}
            <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-7 space-y-3 sm:space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-[#0F171E]">
                    Marks to rank
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Slide to preview estimated overall rank (CRL) for any score.
                  </p>
                </div>
                <span className="font-display text-xl sm:text-2xl font-bold text-blue-600 tabular-nums">
                  {sliderMarks} / 240
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={240}
                step={0.5}
                value={sliderMarks}
                onChange={(e) => setSliderMarks(parseFloat(e.target.value))}
                aria-label="Marks to rank slider"
                className="w-full accent-blue-600 cursor-pointer"
              />

              <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
                <span className="text-sm sm:text-base font-bold text-[#0F171E] tabular-nums">
                  {sliderRank.estimateText}
                </span>
                <span className="text-xs text-zinc-500">
                  Overall rank (CRL), not a category rank.
                </span>
              </div>
            </section>

            <DisclaimerLine />
          </div>
        )}

        {/* TAB 3: My Guidance */}
        {activeTab === 'guidance' && (
          <div role="tabpanel" className="order-2 space-y-4 sm:space-y-6">
            {!showSuggestions ? (
              <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-9 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] space-y-4 sm:space-y-6">
                {/* Progress Indicator */}
                <div className="space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                    <span>
                      Question {guidanceStep + 1} of {GUIDANCE_QUESTIONS.length}
                    </span>
                    <span className="tabular-nums">
                      {Math.round(((guidanceStep + 1) / GUIDANCE_QUESTIONS.length) * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#ECEEF1] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0F171E] transition-all duration-300"
                      style={{
                        width: `${((guidanceStep + 1) / GUIDANCE_QUESTIONS.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Single Question */}
                <div className="space-y-3 sm:space-y-4">
                  <h2 className="font-display text-lg sm:text-2xl font-bold text-[#0F171E] leading-snug">
                    {currentQuestion.question}
                  </h2>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-2.5">
                    {currentQuestion.options.map((opt) => {
                      const selected = guidanceAnswers[currentQuestion.id] === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setGuidanceAnswers((prev) => ({
                              ...prev,
                              [currentQuestion.id]: opt.value,
                            }));
                            if (!isLastQuestion) {
                              setGuidanceStep((s) => s + 1);
                            }
                          }}
                          className={`w-full sm:w-auto text-left sm:text-center px-4 py-2.5 sm:py-3 min-h-[44px] sm:min-h-[46px] rounded-xl sm:rounded-2xl text-[13.5px] sm:text-sm font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#0F171E] text-white'
                              : 'bg-[#F4F5F7] text-zinc-800 border border-[#E2E5EA] hover:border-zinc-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Navigation Controls: Back, Skip, See my suggestions */}
                <div className="pt-3 sm:pt-4 border-t border-[#ECEEF1] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={guidanceStep === 0}
                      onClick={() => setGuidanceStep((s) => Math.max(0, s - 1))}
                      className="px-4 py-2.5 min-h-[42px] rounded-full bg-white border border-[#DFE3E8] text-xs sm:text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      Back
                    </button>
                    {!isLastQuestion && (
                      <button
                        type="button"
                        onClick={() => setGuidanceStep((s) => s + 1)}
                        className="px-4 py-2.5 min-h-[42px] rounded-full text-xs sm:text-sm font-semibold text-zinc-600 hover:text-[#0F171E] cursor-pointer transition-colors"
                      >
                        Skip
                      </button>
                    )}
                  </div>

                  {isLastQuestion && (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setShowSuggestions(true)}
                        className="w-full sm:w-auto px-6 py-3 min-h-[46px] rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer transition-colors"
                      >
                        See my suggestions
                      </button>
                    </div>
                  )}
                </div>
              </section>
            ) : (
              <div className="space-y-4 sm:space-y-5">
                <section className="bg-white rounded-[22px] sm:rounded-[28px] border border-[#E5E7EB] p-4 sm:p-8 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.12)] space-y-4 sm:space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg sm:text-2xl font-bold text-[#0F171E]">
                      Your suggestions
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSuggestions(false);
                        setGuidanceStep(0);
                      }}
                      className="px-3.5 py-2 min-h-[38px] rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs font-semibold text-zinc-800 cursor-pointer transition-colors"
                    >
                      Edit answers
                    </button>
                  </div>

                  <ul className="space-y-2 sm:space-y-3">
                    {guidanceResult.suggestions.map((text, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl sm:rounded-2xl bg-[#F4F5F7] p-3 sm:p-4 flex items-start gap-2.5 sm:gap-3"
                      >
                        <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#0F171E] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <p className="text-[13px] sm:text-sm text-zinc-800 leading-relaxed">{text}</p>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-xl sm:rounded-2xl bg-[#ECFDF5] border border-[#B7EBCD] p-4 sm:p-5 space-y-1 sm:space-y-1.5">
                    <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#065F46] block">
                      Start this week
                    </span>
                    <p className="text-[13.5px] sm:text-[15px] font-medium text-[#064E3B] leading-relaxed">
                      {guidanceResult.startThisWeek}
                    </p>
                  </div>
                </section>

                <DisclaimerLine />
              </div>
            )}
          </div>
        )}

        {/* Mobile-only (< 640px) Secondary Chrome tucked neatly below active tool */}
        <div className="sm:hidden order-3 space-y-2.5 pt-1">
          {creatorIiserStrip}
          <p className="text-xs text-zinc-600 leading-relaxed px-0.5">
            Check your score, explore category targets, or get simple study suggestions.
          </p>
        </div>

        {/* IATX EDGE: COLLEGE DECIDER + AFTER-EXAM COUNSELLING ENTRY CARD (Positioned below predictor cards & above footer) */}
        <section
          onClick={isEligibleForDecider ? handleOpenDecider : undefined}
          className={`order-4 bg-gradient-to-br from-[#ECFDF5] via-[#E3FAE9] to-[#D1FAE5] rounded-[22px] sm:rounded-[28px] border-[2.5px] border-[#065F46] p-4 sm:p-6 shadow-[0_14px_34px_-16px_rgba(6,95,70,0.32)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 transition-all ${
            isEligibleForDecider
              ? 'cursor-pointer hover:shadow-[0_18px_38px_-14px_rgba(6,95,70,0.44)] hover:border-[#044E3A]'
              : ''
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-emerald-900/80">
                Confused which college to choose?
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isEligibleForDecider
                    ? 'bg-white/90 border border-emerald-300 text-[#065F46]'
                    : 'bg-[#065F46] text-white'
                }`}
              >
                {isEligibleForDecider ? (
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <Lock className="w-3 h-3" aria-hidden="true" />
                )}
                <span>
                  {isEligibleForDecider
                    ? 'Unlocked for your account'
                    : deciderAccessConfig.accessMode === 'all_verified'
                      ? 'Verified users'
                      : 'Subscriber only'}
                </span>
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-tight">
              College Decider
            </h2>
            <p className="text-xs sm:text-sm text-emerald-950/80">
              {isEligibleForDecider ? (
                'Answer simple questions. Get your predicted 1–13 IISER order & downloadable PDF.'
              ) : !user ? (
                <>
                  Locked for non-subscribers.{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAuthModal('login', 'Sign in to check your subscriber access.');
                    }}
                    className="font-semibold text-[#065F46] underline underline-offset-2 cursor-pointer"
                  >
                    Sign in
                  </button>{' '}
                  or{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigatePage('subscription');
                    }}
                    className="font-semibold text-[#065F46] underline underline-offset-2 cursor-pointer"
                  >
                    get NSICGP subscription
                  </button>
                  .
                </>
              ) : !user.emailVerified ? (
                'Verify your email to check subscriber access.'
              ) : (
                <>
                  Locked until admin promotes your account to active subscriber.{' '}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigatePage('subscription');
                    }}
                    className="font-semibold text-[#065F46] underline underline-offset-2 cursor-pointer"
                  >
                    View subscription plans
                  </button>
                  .
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={!isEligibleForDecider}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDecider();
            }}
            aria-label={
              isEligibleForDecider
                ? 'Open College Decider'
                : 'College Decider locked for non-subscribers'
            }
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-full text-sm font-semibold transition-all shrink-0 ${
              isEligibleForDecider
                ? 'bg-[#065F46] hover:bg-[#044E3A] text-white shadow-sm cursor-pointer'
                : 'bg-[#065F46]/45 text-white/95 border border-emerald-700/30 opacity-65 cursor-not-allowed'
            }`}
          >
            {isEligibleForDecider ? (
              <>
                <span>Open</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Locked</span>
              </>
            )}
          </button>
        </section>
      </div>
    </div>
  );
}
