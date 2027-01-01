import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Calculator,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  FileCheck2,
  Globe,
  Lightbulb,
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
  type PredictorCategory,
  type PredictorProgram,
  type ProgramStanding,
} from '../data/rankPredictorData';
import {
  readCachedRankPredictorConfig,
  subscribeRankPredictorConfig,
  type RankPredictorConfigRecord,
} from '../services/rankPredictorConfig';
import { useFirebase } from './FirebaseProvider';
import {
  canAccessCollegeDecider,
  DEFAULT_ACCESS_CONFIG,
  loadDeciderAccessConfig,
} from '../features/collegeDecider/storage';
import type { DeciderAccessConfig } from '../features/collegeDecider/types';
import { subscribeRoadmapConfig } from '../features/roadmapGenerator/storage';
import {
  LightWorkspaceShell,
  type WorkspaceNavGroup,
} from './LightWorkspaceShell';

import {
  AlternateCareerGuidancePanel,
  DoxDocumentListPanel,
} from '../features/collegeDecider/ExtraFeaturePanels';

interface RankPredictorPageProps {
  onNavigatePage: (page: PageId) => void;
}

type TabId = 'score' | 'explore' | 'guidance' | 'dox-documents' | 'alternate-careers';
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
      className="relative inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white ring-2 ring-white overflow-hidden shrink-0 transition-transform duration-150 hover:scale-110 hover:!z-30 p-[2px] shadow-[0_2px_6px_rgba(15,23,42,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] focus-visible:!z-30"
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
        <span className="text-[8px] font-bold text-[#0F171E] tracking-tight select-none">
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
      { value: 'jee-iat', label: 'JEE + IAT / NEST' },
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
  return displayValue(val);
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
    <section className="bg-white rounded-3xl border border-[#DCE3EB] p-5 sm:p-8 text-center space-y-3.5 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.14)]">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] tracking-tight">
        {category === 'KM' ? 'Kashmiri Migrant (KM)' : 'PwD'}
      </h2>
      <p className="text-[14px] sm:text-[15px] text-[#334155] max-w-md mx-auto leading-relaxed">
        No reliable estimate for this category yet. Please check the official admissions portal for updates.
      </p>
      <div className="pt-1">
        <a
          href={OFFICIAL_PORTAL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[14px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <span>Check iiseradmission.in</span>
          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

function DisclaimerLine() {
  return (
    <p className="text-[14px] text-[#475569] text-center leading-relaxed px-2">
      Estimates use past trends, not official cutoffs. Verify at{' '}
      <a
        href={OFFICIAL_PORTAL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-2 font-semibold"
      >
        iiseradmission.in
      </a>
      .
    </p>
  );
}

function PastYearRows({
  program,
  category,
}: {
  program: PredictorProgram;
  category: SupportedCategory;
}) {
  if (category !== 'General') {
    return (
      <p className="text-[14px] text-[#334155]">
        Past-year {category} closing ranks:{' '}
        <span className="font-semibold text-[#0F171E]">Not available</span>
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
      <div className="rounded-xl bg-[#F1F5F9] px-3.5 py-2.5">
        <span className="text-[13px] font-medium text-[#475569] block">
          2024 · Category rank
        </span>
        <span className="text-[15px] font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2024)}
        </span>
      </div>
      <div className="rounded-xl bg-[#F1F5F9] px-3.5 py-2.5">
        <span className="text-[13px] font-medium text-[#475569] block">
          2025 · Category rank
        </span>
        <span className="text-[15px] font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2025)}
        </span>
      </div>
      <div className="rounded-xl bg-[#F1F5F9] px-3.5 py-2.5">
        <span className="text-[13px] font-medium text-[#475569] block">
          2026 · Overall CRL
        </span>
        <span className="text-[15px] font-bold text-[#0F171E] tabular-nums mt-0.5 block">
          {displayValue(program.pastGeneral.rank2026)}
        </span>
      </div>
      <div className="rounded-xl bg-[#F1F5F9] px-3.5 py-2.5">
        <span className="text-[13px] font-medium text-[#475569] block">
          2026 · Marks
        </span>
        <span className="text-[15px] font-bold text-[#0F171E] tabular-nums mt-0.5 block">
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
        isAdmin,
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
      isAdmin,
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

  const [predictorConfig, setPredictorConfig] = useState<RankPredictorConfigRecord>(() =>
    readCachedRankPredictorConfig()
  );

  useEffect(() => {
    return subscribeRankPredictorConfig((nextCfg) => {
      setPredictorConfig(nextCfg);
    });
  }, []);

  const predictorPrograms = predictorConfig.programs;
  const predictorPoints = predictorConfig.marksRankPoints;
  const seasonLabel = predictorConfig.seasonLabel || '2027';

  const [activeTab, setActiveTab] = useState<TabId>('score');

  // TAB 1: Target Marks & Closing Rank | Marks to Rank
  const [scoreMode, setScoreMode] = useState<ScoreMode>('target');
  const [lookupCategory, setLookupCategory] = useState<PredictorCategory>('General');
  const [lookupProgramId, setLookupProgramId] = useState<number>(
    () => predictorPrograms[0]?.id ?? 1
  );
  const [showLookupPastYears, setShowLookupPastYears] = useState(false);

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

  const rawMarksTrimmed = scoreMarksInput.trim();
  const rawMarksNum = rawMarksTrimmed !== '' ? parseFloat(rawMarksTrimmed) : null;
  const marksOutOfRange =
    rawMarksNum !== null && !isNaN(rawMarksNum) && (rawMarksNum < 0 || rawMarksNum > 240);

  const liveParsedMarks = clampMarks(scoreMarksInput);
  const liveOverallRank = useMemo(
    () =>
      liveParsedMarks !== null
        ? calculateApproximateOverallRank(liveParsedMarks, predictorPoints)
        : null,
    [liveParsedMarks, predictorPoints]
  );
  const lookupProgram = useMemo(
    () => predictorPrograms.find((p) => p.id === lookupProgramId) ?? predictorPrograms[0],
    [predictorPrograms, lookupProgramId]
  );
  const canSubmitScore = liveParsedMarks !== null && !marksOutOfRange && scoreCategory !== '';

  const invalidateScoreResult = () => {
    if (submittedScore !== null) {
      setSubmittedScore(null);
      setInputsChangedAfterSubmit(true);
      setExpandedScoreIds({});
      setShowAllGroups({});
    }
  };

  const handleGetInsights = () => {
    if (liveParsedMarks === null || marksOutOfRange || scoreCategory === '') return;
    setSubmittedScore({
      marks: liveParsedMarks,
      category: scoreCategory,
      programId: scoreProgramId,
    });
    setInputsChangedAfterSubmit(false);
    setExpandedScoreIds({});
    setShowAllGroups({});
  };

  const scoreEvaluation = useMemo(() => {
    if (!submittedScore) return null;
    if (submittedScore.category === 'PwD' || submittedScore.category === 'KM') {
      return { unsupported: true as const, category: submittedScore.category };
    }

    const cat = submittedScore.category as SupportedCategory;
    const rank = calculateApproximateOverallRank(submittedScore.marks, predictorPoints);
    const list =
      submittedScore.programId === 'all'
        ? predictorPrograms
        : predictorPrograms.filter((p) => p.id === submittedScore.programId);

    const mapped = list.map((program) => ({
      program,
      targetMarks: program.targetMarks[cat],
      closingRank: program.closingRank[cat],
      standing: evaluateProgramStanding(submittedScore.marks, program.targetMarks[cat]),
    }));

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
  }, [submittedScore, predictorPrograms, predictorPoints]);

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

  const exploreFilteredPrograms = useMemo(() => {
    const q = exploreSearch.trim().toLowerCase();
    return predictorPrograms.filter((p) => {
      if (exploreProgramId !== 'all' && p.id !== exploreProgramId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortCampus.toLowerCase().includes(q) ||
        p.degreeType.toLowerCase().includes(q)
      );
    });
  }, [exploreProgramId, exploreSearch, predictorPrograms]);

  const sliderRank = useMemo(
    () => calculateApproximateOverallRank(sliderMarks, predictorPoints),
    [sliderMarks, predictorPoints]
  );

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
    statusToneClass: string;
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
          statusToneClass: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
          items: scoreEvaluation.within,
        },
        {
          key: 'borderline',
          label: 'Borderline',
          statusToneClass: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
          items: scoreEvaluation.borderline,
        },
        {
          key: 'below',
          label: 'Below target',
          statusToneClass: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]',
          items: scoreEvaluation.below,
        },
      ]
    : [];

  const activeTabLabel =
    activeTab === 'score'
      ? scoreMode === 'target'
        ? 'Required Marks'
        : 'Marks to Rank'
      : activeTab === 'explore'
        ? 'Explore Targets'
        : activeTab === 'dox-documents'
          ? 'DOX Document List'
          : activeTab === 'alternate-careers'
            ? 'Alternate Careers'
            : 'My Guidance';

  const primaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'predict',
      label: 'Predict Tools',
      items: [
        {
          id: 'score',
          label: 'Check My Score',
          shortLabel: 'Score',
          icon: Target,
          active: activeTab === 'score',
          onClick: () => setActiveTab('score'),
          children: [
            {
              id: 'score-target',
              label: 'Required Marks & Rank',
              active: scoreMode === 'target',
              onClick: () => {
                setActiveTab('score');
                setScoreMode('target');
              },
            },
            {
              id: 'score-marks',
              label: 'Marks to Rank',
              active: scoreMode === 'marks',
              onClick: () => {
                setActiveTab('score');
                setScoreMode('marks');
              },
            },
          ],
        },
        {
          id: 'explore',
          label: 'Explore Targets',
          shortLabel: 'Explore',
          icon: Search,
          active: activeTab === 'explore',
          onClick: () => setActiveTab('explore'),
        },
        {
          id: 'guidance',
          label: 'My Guidance',
          shortLabel: 'Guidance',
          icon: Lightbulb,
          active: activeTab === 'guidance',
          onClick: () => setActiveTab('guidance'),
        },
      ],
    },
    {
      id: 'resources',
      label: 'Resources & Guides',
      items: [
        {
          id: 'college-decider',
          label: 'College Decider',
          shortLabel: 'Decider',
          icon: Sparkles,
          statusText: accessLoaded ? (isEligibleForDecider ? 'Unlocked' : 'Locked') : undefined,
          statusTone: isEligibleForDecider ? 'success' : 'neutral',
          onClick: () => onNavigatePage('college-decider'),
        },
        {
          id: 'dox-documents',
          label: 'DOX - Document List',
          shortLabel: 'DOX',
          icon: FileCheck2,
          active: activeTab === 'dox-documents',
          statusText: accessLoaded ? (isEligibleForDecider ? 'Unlocked' : 'Locked') : undefined,
          statusTone: isEligibleForDecider ? 'success' : 'neutral',
          onClick: () => setActiveTab('dox-documents'),
        },
        {
          id: 'alternate-careers',
          label: 'Alternate Careers',
          shortLabel: 'Careers',
          icon: Briefcase,
          active: activeTab === 'alternate-careers',
          statusText: 'Free',
          statusTone: 'success',
          onClick: () => setActiveTab('alternate-careers'),
        },
      ],
    },
  ];

  const secondaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'connected',
      label: 'Tools & Links',
      items: [
        ...(showRoadmapBtn
          ? [
              {
                id: 'roadmap-generator',
                label: 'Roadmap Generator',
                shortLabel: 'Roadmap',
                icon: Compass,
                onClick: () => onNavigatePage('roadmap-generator'),
              },
            ]
          : []),
        {
          id: 'home',
          label: 'Back to Home',
          shortLabel: 'Home',
          icon: ArrowLeft,
          onClick: () => onNavigatePage('home'),
        },
        {
          id: 'official-portal',
          label: 'Official IISER Portal',
          shortLabel: 'Official',
          icon: Globe,
          href: OFFICIAL_PORTAL,
        },
      ],
    },
  ];

  const creatorAvatar = (
    <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-white bg-slate-200 shrink-0 shadow-[0_2px_6px_rgba(15,23,42,0.14)]">
      {!avatarError ? (
        <img
          src={CHANNEL.mentorAvatarUrl}
          alt={CHANNEL.creatorName}
          referrerPolicy="no-referrer"
          onError={() => setAvatarError(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="w-full h-full flex items-center justify-center text-[11px] font-bold text-[#0F171E]">
          AJ
        </span>
      )}
    </div>
  );

  const iiserLogosRow = (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <div className="inline-flex items-center gap-2 shrink-0">
        {creatorAvatar}
        <span className="text-[14px] font-semibold text-[#0F171E] leading-tight">
          {CHANNEL.creatorName}
        </span>
      </div>
      <div
        className="flex flex-nowrap items-center -space-x-1.5 py-0.5"
        aria-label="7 IISER institutes"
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

  const nonAffiliationNote = (
    <p className="text-[14px] text-[#475569] leading-snug">
      Independent student guide · Not affiliated with the IISERs.
    </p>
  );

  const mobileTabs = (
    <nav aria-label="Rank predictor sections" className="grid grid-cols-5 gap-1.5">
      {(
        [
          { id: 'score', label: 'Score' },
          { id: 'explore', label: 'Explore' },
          { id: 'guidance', label: 'Guide' },
          { id: 'dox-documents', label: 'DOX' },
          { id: 'alternate-careers', label: 'Careers' },
        ] as { id: TabId; label: string }[]
      ).map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={active}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[44px] px-1.5 py-2 rounded-full text-[12px] sm:text-[13px] font-semibold leading-tight transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
              active
                ? 'bg-[#0F171E] text-white'
                : 'bg-white text-[#0F171E] border border-[#CBD5E1] hover:bg-[#F8FAFC]'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </nav>
  );

  return (
    <LightWorkspaceShell
      pageTitle="IAT Rank Predictor"
      breadcrumbs={['IATX Edge', 'Rank Predictor', activeTabLabel]}
      primaryGroups={primaryGroups}
      secondaryGroups={secondaryGroups}
      mobileTabs={mobileTabs}
      sidebarSubtitle="Rank Predictor"
      contentMaxWidthClass="max-w-[980px]"
      workspaceTheme="rank-predictor-aurora-silk"
      desktopTopAction={
        <button
          type="button"
          onClick={() => onNavigatePage('college-decider')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[13.5px] font-semibold text-[#0F171E] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <Sparkles className="w-4 h-4 shrink-0 text-[#065F46]" aria-hidden="true" />
          <span>College Decider</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      }
      sidebarFooter={
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            {creatorAvatar}
            <div className="min-w-0 leading-tight">
              <span className="text-[13.5px] font-semibold text-[#0F171E] block">
                {CHANNEL.creatorName}
              </span>
              <span className="text-[12px] text-[#475569] block">7 IISERs covered</span>
            </div>
          </div>
          <p className="text-[12px] text-[#475569] leading-snug">
            Not affiliated with the IISERs.
          </p>
        </div>
      }
      sidebarCollapsedFooter={creatorAvatar}
      drawerFooter={nonAffiliationNote}
    >
      <div className="space-y-4 md:space-y-5">
        {/* COMPACT DESKTOP/TABLET HEADER (fits primary input above the fold on 1366x768 & 1024x768) */}
        <header className="hidden md:flex items-center justify-between gap-5 pb-1">
          <div className="min-w-0 space-y-1.5">
            <h1 className="font-display text-[26px] lg:text-[30px] font-bold tracking-[-0.03em] text-[#0F171E] leading-tight">
              IAT {seasonLabel} Marks &amp; Rank Predictor
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {iiserLogosRow}
            </div>
            <p className="text-[14px] text-[#475569] leading-snug">
              Independent student guide · Not affiliated with the IISERs.
            </p>
          </div>
          <div className="hidden lg:flex shrink-0 w-16 h-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EFF6FF] to-[#E6F4F1] p-1.5">
            <img
              src="/assets/aistudio/Cheering_Graduate_with_Diploma__1__5dff88d1.png"
              alt="Graduate holding diploma"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain"
            />
          </div>
        </header>

        {/* TAB 1: CHECK MY SCORE */}
        {activeTab === 'score' && (
          <div role="tabpanel" className="space-y-4">
            {/* Mode Switcher: Single column on tiny 320px if zoomed, compact 2-up at >=360px */}
            <div
              role="group"
              aria-label="Choose predictor tool"
              className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={scoreMode === 'target'}
                onClick={() => setScoreMode('target')}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  scoreMode === 'target'
                    ? 'bg-[#0F171E] text-white'
                    : 'bg-white text-[#0F171E] border border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Required Marks</span>
              </button>

              <button
                type="button"
                aria-pressed={scoreMode === 'marks'}
                onClick={() => setScoreMode('marks')}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-2xl text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  scoreMode === 'marks'
                    ? 'bg-[#0F171E] text-white'
                    : 'bg-white text-[#0F171E] border border-[#CBD5E1] hover:bg-[#F8FAFC]'
                }`}
              >
                <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Marks to Rank</span>
              </button>
            </div>

            {/* TOOL 1A: REQUIRED MARKS & CLOSING RANK */}
            {scoreMode === 'target' && (
              <div className="space-y-4">
                {/* Input Card (single column on mobile, 2 columns >= 640px) */}
                <section className="bg-white md:bg-white/82 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-[#0F171E]/[0.08] p-4 sm:p-6 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.14)] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_12px_32px_-22px_rgba(15,23,42,0.12)]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <label
                        htmlFor="lookup-category"
                        className="block text-[14px] font-semibold text-[#0F171E]"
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
                          className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors cursor-pointer"
                        >
                          {PREDICTOR_CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <label
                        htmlFor="lookup-programme"
                        className="block text-[14px] font-semibold text-[#0F171E]"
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
                          className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors cursor-pointer"
                        >
                          {predictorPrograms.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                {/* Result Card (Biggest number first, zero nested bordered cards) */}
                {lookupCategory === 'PwD' || lookupCategory === 'KM' ? (
                  <UnsupportedCategoryCard category={lookupCategory} />
                ) : (
                  (() => {
                    const cat = lookupCategory as SupportedCategory;
                    const targetMarks = lookupProgram.targetMarks[cat];
                    const closingRank = lookupProgram.closingRank[cat];
                    const wideRange = hasAsterisk(closingRank);

                    return (
                      <div className="white-shimmer-shell">
                        <section className="relative z-10 overflow-hidden bg-white md:bg-white/92 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-0 p-5 sm:p-7 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.16)] md:shadow-none space-y-5">
                          <span aria-hidden="true" className="white-shimmer-sheen z-0" />
                          <div className="relative z-10 space-y-5">
                        {/* Biggest number first */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                          <div className="space-y-1">
                            <span className="text-[14px] font-semibold text-[#475569] block">
                              {seasonLabel} Target Marks ({cat})
                            </span>
                            <div className="font-display text-[clamp(2.2rem,9vw,3.75rem)] font-bold tracking-[-0.035em] leading-[1.05] text-[#0F171E] tabular-nums break-words">
                              {displayValue(targetMarks)}
                            </div>
                            <span className="text-[14px] text-[#334155] block">
                              out of 240 · {lookupProgram.name}
                            </span>
                          </div>

                          <div className="pt-4 border-t border-[#E2E8F0] md:pt-0 md:border-t-0 md:border-l md:pl-6 space-y-1">
                            <span className="text-[14px] font-semibold text-[#475569] block">
                              {seasonLabel} Est. Closing Rank
                            </span>
                            <div className="font-display text-[clamp(1.75rem,7vw,3rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#0F171E] tabular-nums break-words">
                              {formatClosingRank(closingRank)}
                            </div>
                            <span className="text-[14px] text-[#334155] block">
                              Overall CRL{wideRange ? ' · * wider range' : ''}
                            </span>
                          </div>
                        </div>

                        {/* Secondary details: tap to expand */}
                        <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                          <button
                            type="button"
                            aria-expanded={showLookupPastYears}
                            onClick={() => setShowLookupPastYears((prev) => !prev)}
                            className="inline-flex items-center gap-2 min-h-[44px] text-[14px] font-semibold text-[#0F171E] hover:text-[#1D4ED8] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-lg"
                          >
                            <span>
                              {showLookupPastYears ? 'Hide past-year data' : 'Show past-year data'}
                            </span>
                            {showLookupPastYears ? (
                              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                          </button>

                          {showLookupPastYears && (
                            <div className="space-y-2">
                              <PastYearRows program={lookupProgram} category={cat} />
                              {cat === 'General' && (
                                <p className="text-[14px] text-[#475569] leading-relaxed">
                                  2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Single obvious Cobalt primary action */}
                        <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <p className="text-[14px] text-[#334155]">
                            Have a score in mind? See your estimated rank.
                          </p>
                          <button
                            type="button"
                            onClick={() => setScoreMode('marks')}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[15px] font-semibold shadow-[0_8px_18px_-8px_rgba(29,78,216,0.55)] md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 transition-all cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                          >
                            <span>Check my marks</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
                          </div>
                        </section>
                      </div>
                    );
                  })()
                )}

                <DisclaimerLine />
              </div>
            )}

            {/* TOOL 1B: MARKS TO RANK */}
            {scoreMode === 'marks' && (
              <div className="space-y-4">
                <section className="bg-white md:bg-white/82 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-[#0F171E]/[0.08] p-4 sm:p-7 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.16)] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_12px_32px_-22px_rgba(15,23,42,0.12)] space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E]">
                      Marks to Rank
                    </h2>
                    <p className="text-[14px] text-[#334155]">
                      Enter your target marks (0–240) to estimate your overall rank (CRL).
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="tab1-marks"
                        className="block text-[14px] font-semibold text-[#0F171E]"
                      >
                        Your marks (0–240)
                      </label>
                      <input
                        id="tab1-marks"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={240}
                        step={0.5}
                        value={scoreMarksInput}
                        onChange={(e) => {
                          setScoreMarksInput(e.target.value);
                          invalidateScoreResult();
                        }}
                        placeholder="e.g. 145"
                        className="w-full min-h-[50px] scroll-mb-24 rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 text-[16px] font-bold text-[#0F171E] placeholder-[#64748B] tabular-nums focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors"
                      />
                      {marksOutOfRange && (
                        <p role="alert" className="text-[14px] font-medium text-[#991B1B]">
                          Please enter marks between 0 and 240.
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-1">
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
                        className="w-full min-h-[36px] accent-[#1D4ED8] cursor-pointer"
                      />
                      <div className="flex items-center justify-between text-[13px] font-medium text-[#475569] tabular-nums">
                        <span>0</span>
                        <span>60</span>
                        <span>120</span>
                        <span>180</span>
                        <span>240</span>
                      </div>
                    </div>
                  </div>

                  {/* Biggest number first in flat tonal well (no nested border card) */}
                  <div className="rounded-2xl bg-[#F1F5F9] p-5 sm:p-6 text-center space-y-1.5">
                    {liveOverallRank && liveParsedMarks !== null && !marksOutOfRange ? (
                      <>
                        <span className="text-[14px] font-semibold text-[#475569] block">
                          Estimated Overall Rank (CRL)
                        </span>
                        <div className="font-display text-[clamp(2rem,9vw,3.5rem)] font-bold tracking-[-0.035em] leading-[1.06] text-[#0F171E] tabular-nums break-words">
                          {liveOverallRank.estimateText}
                        </div>
                        <p className="text-[14px] text-[#334155]">
                          At <strong className="text-[#0F171E] tabular-nums">{liveParsedMarks} / 240</strong> · Overall rank, not category rank.
                        </p>
                      </>
                    ) : (
                      <p className="text-[14px] font-medium text-[#475569] py-2">
                        Enter your marks above or slide the bar to see your estimated rank.
                      </p>
                    )}
                  </div>

                  {/* Optional programme comparison inside same card via hairline divider */}
                  <div className="pt-5 border-t border-[#E2E8F0] space-y-4">
                    <div className="space-y-0.5">
                      <h3 className="font-display text-[17px] font-bold text-[#0F171E]">
                        Compare with programmes
                      </h3>
                      <p className="text-[14px] text-[#334155]">
                        Select your category to see which programmes match your score.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5 min-w-0">
                        <label
                          htmlFor="tab1-category"
                          className="block text-[14px] font-semibold text-[#0F171E]"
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
                            className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors cursor-pointer"
                          >
                            <option value="">Select category</option>
                            {PREDICTOR_CATEGORIES.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5 min-w-0">
                        <label
                          htmlFor="tab1-programme"
                          className="block text-[14px] font-semibold text-[#0F171E]"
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
                            className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors cursor-pointer"
                          >
                            <option value="all">All programmes</option>
                            {predictorPrograms.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        disabled={!canSubmitScore}
                        onClick={handleGetInsights}
                        className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] disabled:bg-[#E2E8F0] disabled:md:bg-[#E2E8F0] disabled:text-[#475569] disabled:md:text-[#475569] disabled:cursor-not-allowed text-white text-[15px] font-semibold shadow-[0_8px_18px_-8px_rgba(29,78,216,0.55)] md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 disabled:shadow-none disabled:md:shadow-none disabled:md:ring-0 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                      >
                        Get my insights
                      </button>
                      {inputsChangedAfterSubmit && (
                        <p className="text-[14px] font-medium text-[#92400E]">
                          Inputs changed — tap Get my insights again to refresh.
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                {/* Results */}
                {scoreEvaluation && scoreEvaluation.unsupported && (
                  <UnsupportedCategoryCard category={scoreEvaluation.category} />
                )}

                {scoreEvaluation && !scoreEvaluation.unsupported && (
                  <div className="space-y-4">
                    <section className="rounded-2xl bg-[#F1F5F9] px-4 py-3.5 sm:px-5 sm:py-4">
                      <p className="text-[14px] sm:text-[15px] text-[#0F171E] leading-relaxed">
                        {scoreEvaluation.total === 1 ? (
                          <>
                            At <strong className="tabular-nums">{scoreEvaluation.marks} / 240</strong> ({scoreEvaluation.category}), this programme is{' '}
                            <strong>
                              {scoreEvaluation.within.length === 1
                                ? 'within range'
                                : scoreEvaluation.borderline.length === 1
                                  ? 'borderline'
                                  : 'below target'}
                            </strong>
                            .
                          </>
                        ) : (
                          <>
                            Across {scoreEvaluation.total} programmes ({scoreEvaluation.category}) at{' '}
                            <strong className="tabular-nums">{scoreEvaluation.marks} / 240</strong>:{' '}
                            <strong>{scoreEvaluation.within.length}</strong> within range,{' '}
                            <strong>{scoreEvaluation.borderline.length}</strong> borderline,{' '}
                            <strong>{scoreEvaluation.below.length}</strong> below target.
                          </>
                        )}
                      </p>
                    </section>

                    {scoreGroupConfigs.map((group) => {
                      if (group.items.length === 0) return null;
                      const showingAll = Boolean(showAllGroups[group.key]);
                      const visibleItems = showingAll ? group.items : group.items.slice(0, 3);
                      const hiddenCount = group.items.length - visibleItems.length;

                      return (
                        <section key={group.key} className="space-y-2.5">
                          <div className="flex items-center gap-2 px-1">
                            <span
                              className={`px-3 py-1 rounded-full border text-[13px] font-bold ${group.statusToneClass}`}
                            >
                              {group.label}
                            </span>
                            <span className="text-[14px] font-semibold text-[#475569] tabular-nums">
                              {group.items.length}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {visibleItems.map(({ program, targetMarks, closingRank, standing }) => {
                              const isExpanded = Boolean(expandedScoreIds[program.id]);
                              const gapText =
                                standing.status === 'below'
                                  ? standing.label
                                  : standing.status === 'borderline'
                                    ? 'Borderline'
                                    : 'Within range';

                              return (
                                <article
                                  key={program.id}
                                  className="bg-white rounded-2xl border border-[#DCE3EB] overflow-hidden"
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
                                    className="w-full min-h-[56px] p-4 flex items-start justify-between gap-3 text-left cursor-pointer hover:bg-[#F8FAFC] transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#1D4ED8]"
                                  >
                                    <div className="min-w-0 space-y-1">
                                      <h3 className="font-display text-[16px] font-bold text-[#0F171E] leading-snug">
                                        {program.name}
                                      </h3>
                                      <p className="text-[14px] text-[#334155] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        <span>
                                          Target: <strong className="tabular-nums text-[#0F171E]">{displayValue(targetMarks)}</strong> / 240
                                        </span>
                                        <span aria-hidden="true" className="text-[#64748B]">·</span>
                                        <span className="font-semibold text-[#0F171E]">{gapText}</span>
                                      </p>
                                    </div>
                                    <span className="w-9 h-9 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#0F171E] shrink-0 mt-0.5">
                                      {isExpanded ? (
                                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                                      ) : (
                                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                      )}
                                    </span>
                                  </button>

                                  {isExpanded && (
                                    <div className="border-t border-[#E2E8F0] px-4 py-4 space-y-3 bg-[#F8FAFC]">
                                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                                        <span className="text-[14px] font-medium text-[#475569]">
                                          {seasonLabel} Est. Closing Rank · Overall CRL ({scoreEvaluation.category})
                                        </span>
                                        <span className="text-[16px] font-bold text-[#0F171E] tabular-nums">
                                          {formatClosingRank(closingRank)}
                                        </span>
                                      </div>
                                      {hasAsterisk(closingRank) && (
                                        <p className="text-[14px] text-[#475569]">
                                          * Wider estimated range from source data.
                                        </p>
                                      )}
                                      <PastYearRows
                                        program={program}
                                        category={scoreEvaluation.category}
                                      />
                                      {scoreEvaluation.category === 'General' && (
                                        <p className="text-[14px] text-[#475569]">
                                          2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them directly.
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </article>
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
                              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer transition-colors"
                            >
                              {showingAll ? 'Show less' : `Show more (${hiddenCount})`}
                            </button>
                          )}
                        </section>
                      );
                    })}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab('guidance')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-full bg-[#0F171E] hover:bg-black text-white text-[15px] font-semibold transition-colors cursor-pointer"
                      >
                        <span>Get study suggestions</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <DisclaimerLine />
              </div>
            )}
          </div>
        )}

        {/* TAB 2: EXPLORE TARGETS */}
        {activeTab === 'explore' && (
          <div role="tabpanel" className="space-y-4">
            <section className="bg-white rounded-3xl border border-[#DCE3EB] p-4 sm:p-6 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.14)] space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5 min-w-0">
                  <label
                    htmlFor="explore-programme"
                    className="block text-[14px] font-semibold text-[#0F171E]"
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
                      className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white cursor-pointer"
                    >
                      <option value="all">All programmes</option>
                      {predictorPrograms.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <label
                    htmlFor="explore-category"
                    className="block text-[14px] font-semibold text-[#0F171E]"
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
                      className="w-full min-h-[48px] scroll-mb-24 appearance-none rounded-2xl bg-[#F4F6F9] border border-[#CBD5E1] px-4 pr-10 text-[16px] font-semibold text-[#0F171E] focus:outline-none focus:border-[#1D4ED8] focus:bg-white cursor-pointer"
                    >
                      <option value="all">All categories</option>
                      {PREDICTOR_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-5 h-5 text-[#475569] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              {exploreProgramId === 'all' && exploreCategory !== 'PwD' && exploreCategory !== 'KM' && (
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#475569] pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={exploreSearch}
                    onChange={(e) => setExploreSearch(e.target.value)}
                    placeholder="Search campus or programme"
                    aria-label="Search campus or programme"
                    className="w-full min-h-[48px] scroll-mb-24 rounded-full bg-[#F4F6F9] border border-[#CBD5E1] pl-11 pr-4 text-[16px] text-[#0F171E] placeholder-[#64748B] focus:outline-none focus:border-[#1D4ED8] focus:bg-white transition-colors"
                  />
                </div>
              )}
            </section>

            {exploreCategory === 'PwD' || exploreCategory === 'KM' ? (
              <UnsupportedCategoryCard category={exploreCategory} />
            ) : exploreProgramId !== 'all' && exploreCategory !== 'all' ? (
              (() => {
                const prog = predictorPrograms.find((p) => p.id === exploreProgramId);
                if (!prog) return null;
                const cat = exploreCategory as SupportedCategory;
                return (
                  <section className="bg-white rounded-3xl border border-[#DCE3EB] p-5 sm:p-7 space-y-5">
                    <div className="space-y-0.5">
                      <span className="text-[14px] font-medium text-[#475569]">
                        {prog.shortCampus} · {cat}
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-snug">
                        {prog.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="rounded-2xl bg-[#F1F5F9] p-4 space-y-1">
                        <span className="text-[14px] font-medium text-[#475569] block">
                          Target marks ({cat})
                        </span>
                        <span className="font-display text-3xl font-bold text-[#0F171E] tabular-nums block">
                          {displayValue(prog.targetMarks[cat])}
                        </span>
                        <span className="text-[14px] text-[#334155]">out of 240</span>
                      </div>

                      <div className="rounded-2xl bg-[#F1F5F9] p-4 space-y-1">
                        <span className="text-[14px] font-medium text-[#475569] block">
                          Est. closing rank
                        </span>
                        <span className="font-display text-2xl sm:text-3xl font-bold text-[#0F171E] tabular-nums block break-words">
                          {formatClosingRank(prog.closingRank[cat])}
                        </span>
                        <span className="text-[14px] text-[#334155] block">
                          {hasAsterisk(prog.closingRank[cat]) ? 'Overall CRL (* wider)' : 'Overall CRL'}
                        </span>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
                      <h3 className="text-[14px] font-semibold text-[#0F171E]">Past years</h3>
                      <PastYearRows program={prog} category={cat} />
                      {cat === 'General' && (
                        <p className="text-[14px] text-[#475569]">
                          2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                        </p>
                      )}
                    </div>
                  </section>
                );
              })()
            ) : exploreProgramId !== 'all' && exploreCategory === 'all' ? (
              (() => {
                const prog = predictorPrograms.find((p) => p.id === exploreProgramId);
                if (!prog) return null;
                return (
                  <section className="bg-white rounded-3xl border border-[#DCE3EB] p-5 sm:p-7 space-y-5">
                    <div className="space-y-0.5">
                      <span className="text-[14px] font-medium text-[#475569]">
                        {prog.shortCampus} · All categories
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-snug">
                        {prog.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
                      {SUPPORTED_CATEGORIES.map((cat) => (
                        <div
                          key={cat}
                          className="rounded-2xl bg-[#F1F5F9] p-3.5 flex md:flex-col justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <span className="text-[14px] font-bold text-[#0F171E] block">{cat}</span>
                            <span className="font-display text-xl font-bold text-[#0F171E] tabular-nums block">
                              {displayValue(prog.targetMarks[cat])}
                            </span>
                            <span className="text-[13px] text-[#475569] block">marks</span>
                          </div>
                          <div className="text-right md:text-left md:pt-2 md:border-t md:border-[#CBD5E1] space-y-0.5">
                            <span className="text-[13px] text-[#475569] block">CRL</span>
                            <span className="text-[14px] font-semibold text-[#0F171E] tabular-nums block">
                              {formatClosingRank(prog.closingRank[cat])}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-[14px] text-[#475569]">
                      PwD and Kashmiri Migrant (KM): No reliable estimate for this category yet.
                    </p>

                    <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
                      <h3 className="text-[14px] font-semibold text-[#0F171E]">
                        Past years (General only)
                      </h3>
                      <PastYearRows program={prog} category="General" />
                      <p className="text-[14px] text-[#475569]">
                        2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                      </p>
                    </div>
                  </section>
                );
              })()
            ) : exploreCategory !== 'all' ? (
              <section className="space-y-2.5">
                {exploreFilteredPrograms.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#DCE3EB] p-6 text-center space-y-3">
                    <p className="text-[15px] text-[#334155]">No matching programmes found.</p>
                    <button
                      type="button"
                      onClick={() => setExploreSearch('')}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white border border-[#CBD5E1] text-[14px] font-semibold text-[#0F171E] cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  exploreFilteredPrograms.map((prog) => {
                    const cat = exploreCategory as SupportedCategory;
                    const expanded = Boolean(expandedExploreIds[prog.id]);
                    return (
                      <article
                        key={prog.id}
                        className="bg-white rounded-2xl border border-[#DCE3EB] overflow-hidden"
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
                          className="w-full min-h-[56px] p-4 flex items-start justify-between gap-3 text-left cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <h3 className="font-display text-[16px] font-bold text-[#0F171E] leading-snug">
                              {prog.name}
                            </h3>
                            <p className="text-[14px] text-[#334155] tabular-nums">
                              Target: <strong className="text-[#0F171E]">{displayValue(prog.targetMarks[cat])}</strong> ({cat}) · CRL: {formatClosingRank(prog.closingRank[cat])}
                            </p>
                          </div>
                          <span className="w-9 h-9 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#0F171E] shrink-0">
                            {expanded ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                        {expanded && (
                          <div className="px-4 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-2.5">
                            <PastYearRows program={prog} category={cat} />
                            {cat === 'General' && (
                              <p className="text-[14px] text-[#475569]">
                                2024 and 2025 are category ranks; 2026 is overall CRL. Do not compare them as the same rank type.
                              </p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </section>
            ) : (
              <section className="space-y-2.5">
                {exploreFilteredPrograms.length === 0 ? (
                  <div className="bg-white rounded-3xl border border-[#DCE3EB] p-6 text-center space-y-3">
                    <p className="text-[15px] text-[#334155]">No matching programmes found.</p>
                    <button
                      type="button"
                      onClick={() => setExploreSearch('')}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-white border border-[#CBD5E1] text-[14px] font-semibold text-[#0F171E] cursor-pointer"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  exploreFilteredPrograms.map((prog) => {
                    const expanded = Boolean(expandedExploreIds[prog.id]);
                    return (
                      <article
                        key={prog.id}
                        className="bg-white rounded-2xl border border-[#DCE3EB] overflow-hidden"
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
                          className="w-full min-h-[56px] p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#F8FAFC] transition-colors"
                        >
                          <div className="min-w-0">
                            <h3 className="font-display text-[16px] font-bold text-[#0F171E] leading-snug">
                              {prog.name}
                            </h3>
                            <p className="text-[14px] text-[#475569] mt-0.5">
                              {expanded ? 'Hide category targets' : 'Tap to view all categories'}
                            </p>
                          </div>
                          <span className="w-9 h-9 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#0F171E] shrink-0">
                            {expanded ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>
                        </button>
                        {expanded && (
                          <div className="px-4 py-4 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                              {SUPPORTED_CATEGORIES.map((cat) => (
                                <div
                                  key={cat}
                                  className="rounded-xl bg-white p-3 flex sm:flex-col justify-between gap-1.5"
                                >
                                  <div>
                                    <span className="text-[14px] font-bold text-[#0F171E] block">
                                      {cat}
                                    </span>
                                    <span className="text-[15px] font-bold text-[#0F171E] tabular-nums block">
                                      {displayValue(prog.targetMarks[cat])} marks
                                    </span>
                                  </div>
                                  <div className="text-right sm:text-left">
                                    <span className="text-[13px] text-[#475569] block">CRL</span>
                                    <span className="text-[14px] font-semibold text-[#0F171E] tabular-nums">
                                      {formatClosingRank(prog.closingRank[cat])}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <p className="text-[14px] text-[#475569]">
                              PwD &amp; KM: No reliable estimate yet. Past-year records available for General only.
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {/* Quick Marks-to-Rank Slider */}
            <section className="bg-white rounded-3xl border border-[#DCE3EB] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F171E]">
                    Marks to rank
                  </h2>
                  <p className="text-[14px] text-[#475569]">
                    Slide to preview estimated overall rank (CRL).
                  </p>
                </div>
                <span className="font-display text-2xl font-bold text-[#1D4ED8] tabular-nums">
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
                className="w-full min-h-[36px] accent-[#1D4ED8] cursor-pointer"
              />

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[16px] font-bold text-[#0F171E] tabular-nums">
                  {sliderRank.estimateText}
                </span>
                <span className="text-[14px] text-[#475569]">
                  Overall rank (CRL)
                </span>
              </div>
            </section>

            <DisclaimerLine />
          </div>
        )}

        {/* TAB 3: MY GUIDANCE */}
        {activeTab === 'guidance' && (
          <div role="tabpanel" className="space-y-4">
            {!showSuggestions ? (
              <section className="bg-white md:bg-white/82 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-[#0F171E]/[0.08] p-5 sm:p-7 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.16)] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_12px_32px_-22px_rgba(15,23,42,0.12)] space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[14px] font-medium text-[#475569]">
                    <span>
                      Question {guidanceStep + 1} of {GUIDANCE_QUESTIONS.length}
                    </span>
                    <span className="tabular-nums font-semibold text-[#0F171E]">
                      {Math.round(((guidanceStep + 1) / GUIDANCE_QUESTIONS.length) * 100)}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                      style={{
                        width: `${((guidanceStep + 1) / GUIDANCE_QUESTIONS.length) * 100}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-3.5">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-snug">
                    {currentQuestion.question}
                  </h2>

                  <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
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
                          className={`w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-2xl text-left sm:text-center text-[15px] font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                            selected
                              ? 'bg-[#0F171E] text-white'
                              : 'bg-[#F4F6F9] text-[#0F171E] border border-[#CBD5E1] hover:border-[#0F171E]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={guidanceStep === 0}
                      onClick={() => setGuidanceStep((s) => Math.max(0, s - 1))}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-white border border-[#CBD5E1] text-[14px] font-semibold text-[#0F171E] hover:border-[#0F171E] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      Back
                    </button>
                    {!isLastQuestion && (
                      <button
                        type="button"
                        onClick={() => setGuidanceStep((s) => s + 1)}
                        className="min-h-[44px] px-4 py-2.5 rounded-full text-[14px] font-semibold text-[#334155] hover:text-[#0F171E] cursor-pointer transition-colors"
                      >
                        Skip
                      </button>
                    )}
                  </div>

                  {isLastQuestion && (
                    <button
                      type="button"
                      onClick={() => setShowSuggestions(true)}
                      className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[15px] font-semibold shadow-[0_8px_18px_-8px_rgba(29,78,216,0.55)] md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer transition-all"
                    >
                      See my suggestions
                    </button>
                  )}
                </div>
              </section>
            ) : (
              <div className="space-y-4">
                <section className="bg-white md:bg-white/82 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-[#0F171E]/[0.08] p-5 sm:p-7 shadow-[0_12px_32px_-22px_rgba(15,23,42,0.16)] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_12px_32px_-22px_rgba(15,23,42,0.12)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E]">
                      Your suggestions
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSuggestions(false);
                        setGuidanceStep(0);
                      }}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[14px] font-semibold text-[#0F171E] cursor-pointer transition-colors"
                    >
                      Edit answers
                    </button>
                  </div>

                  <ul className="space-y-2.5">
                    {guidanceResult.suggestions.map((text, idx) => (
                      <li
                        key={idx}
                        className="rounded-2xl bg-[#F1F5F9] p-4 flex items-start gap-3"
                      >
                        <span className="w-6 h-6 rounded-full bg-[#0F171E] text-white text-[13px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                          {idx + 1}
                        </span>
                        <p className="text-[14px] sm:text-[15px] text-[#0F171E] leading-relaxed">
                          {text}
                        </p>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-2xl bg-[#ECFDF5] border border-[#A7F3D0] p-4 sm:p-5 space-y-1">
                    <span className="text-[13px] font-bold text-[#065F46] block">
                      Start this week
                    </span>
                    <p className="text-[15px] font-medium text-[#064E3B] leading-relaxed">
                      {guidanceResult.startThisWeek}
                    </p>
                  </div>
                </section>

                <DisclaimerLine />
              </div>
            )}
          </div>
        )}

        {/* INHERENT FEATURE: DOX - DOCUMENT LIST FOR IISER (SUBSCRIBER ONLY) */}
        {activeTab === 'dox-documents' && (
          <section className="bg-white md:bg-white/85 md:backdrop-blur-md rounded-2xl border border-[#E2E8F0] md:border-[#0F171E]/[0.08] p-4 sm:p-6 lg:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            {isEligibleForDecider ? (
              <DoxDocumentListPanel />
            ) : (
              <div className="space-y-4 max-w-xl">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[12px] font-bold uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Subscriber Only</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0F171E]">
                  DOX - Document List is subscriber only
                </h2>
                <p className="text-[14px] sm:text-[15px] text-[#334155] leading-relaxed">
                  Sign in with an active NSICGP Season 2 subscriber account to unlock the complete IISER document verification checklist alongside College Decider.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigatePage('subscription')}
                    className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-[#1E293B] text-white text-[13.5px] font-bold cursor-pointer transition-colors"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>View Subscription</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openAuthModal('login', 'Sign in to check your subscriber access.')
                    }
                    className="inline-flex items-center px-5 min-h-[44px] rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F171E] text-[13.5px] font-semibold cursor-pointer transition-colors"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* INHERENT FEATURE: ALTERNATE CAREER GUIDANCE (FREE) */}
        {activeTab === 'alternate-careers' && (
          <section className="bg-white md:bg-white/85 md:backdrop-blur-md rounded-2xl border border-[#E2E8F0] md:border-[#0F171E]/[0.08] p-4 sm:p-6 lg:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <AlternateCareerGuidancePanel />
          </section>
        )}

        {/* COLLEGE DECIDER ENTRY CARD (desktop: White Obsidian Blue Shimmer; mobile: untouched) */}
        <div className="white-shimmer-shell">
          <section
            className="relative z-10 overflow-hidden bg-white md:bg-white/92 md:backdrop-blur-md rounded-3xl border border-[#DCE3EB] md:border-0 p-5 sm:p-6 shadow-[0_10px_28px_-20px_rgba(15,23,42,0.12)] md:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <span aria-hidden="true" className="white-shimmer-sheen z-0" />
            <div className="relative z-10 space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F171E]">
                  College Decider
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[12.5px] font-bold ${
                    !accessLoaded
                      ? 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                      : isEligibleForDecider
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                        : 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  {!accessLoaded ? (
                    <span>Checking access</span>
                  ) : isEligibleForDecider ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Unlocked</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {deciderAccessConfig.accessMode === 'all_verified'
                          ? 'Verified users'
                          : 'Subscriber only'}
                      </span>
                    </>
                  )}
                </span>
              </div>

              <p className="text-[14px] text-[#334155] leading-relaxed">
                {!accessLoaded ? (
                  'Checking your account access for College Decider...'
                ) : isEligibleForDecider ? (
                  'Answer simple questions to get your predicted 1–13 IISER order and downloadable PDF.'
                ) : !user ? (
                  <>
                    Locked for non-subscribers.{' '}
                    <button
                      type="button"
                      onClick={() =>
                        openAuthModal('login', 'Sign in to check your subscriber access.')
                      }
                      className="font-semibold text-[#1D4ED8] underline underline-offset-2 cursor-pointer"
                    >
                      Sign in
                    </button>{' '}
                    or{' '}
                    <button
                      type="button"
                      onClick={() => onNavigatePage('subscription')}
                      className="font-semibold text-[#1D4ED8] underline underline-offset-2 cursor-pointer"
                    >
                      view plans
                    </button>
                    .
                  </>
                ) : !user.emailVerified ? (
                  'Verify your email to check subscriber access.'
                ) : (
                  <>
                    Locked until your account has an active subscription.{' '}
                    <button
                      type="button"
                      onClick={() => onNavigatePage('subscription')}
                      className="font-semibold text-[#1D4ED8] underline underline-offset-2 cursor-pointer"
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
              onClick={handleOpenDecider}
              aria-label={
                isEligibleForDecider
                  ? 'Open College Decider'
                  : 'College Decider locked for non-subscribers'
              }
              className={`relative z-10 w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-full text-[14px] font-semibold transition-all shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                isEligibleForDecider
                  ? 'bg-white border border-[#0F171E] text-[#0F171E] hover:bg-[#0F171E] hover:text-white md:bg-[#0F171E] md:text-white md:border-[#0F171E] md:hover:bg-[#141E2D] md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.45)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer'
                  : 'bg-[#F1F5F9] border border-[#CBD5E1] text-[#475569] cursor-not-allowed'
              }`}
            >
              {isEligibleForDecider ? (
                <>
                  <span>Open College Decider</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Locked</span>
                </>
              )}
            </button>
          </section>
        </div>

        {/* Mobile/landscape creator strip + ALWAYS-VISIBLE non-affiliation note */}
        <footer className="md:hidden pt-1 pb-2 space-y-2">
          {iiserLogosRow}
          {nonAffiliationNote}
        </footer>
      </div>
    </LightWorkspaceShell>
  );
}
