import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  FileText,
  Info,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PageId } from '../../data/iatxPortalData';
import { calculateApproximateOverallRank } from '../../data/rankPredictorData';
import { trackEvent } from '../../services/analytics';
import { useFirebase } from '../../components/FirebaseProvider';
import {
  DECIDER_PROGRAMS,
  INDIAN_STATES_AND_UTS,
  TAG_LABELS,
} from './programs';
import { evaluateCollegeDecider } from './scoring';
import {
  canAccessCollegeDecider,
  createInitialSessionState,
  DEFAULT_ACCESS_CONFIG,
  deleteMyDeciderSubmission,
  loadDeciderAccessConfig,
  loadLocalDeciderDraft,
  loadMyDeciderSubmission,
  loadPremiumDeciderContent,
  saveLocalDeciderDraft,
  saveMyDeciderSubmission,
} from './storage';
import type {
  BtechFallbackPref,
  CdsPreference,
  DeciderAccessConfig,
  DeciderMode,
  DeciderSessionState,
  EconomicsInterestPref,
  MattersMoreOption,
  ModeAAnswers,
  ModeBAnswers,
  PremiumDeciderContent,
  RegionName,
  TagKey,
} from './types';

interface CollegeDeciderFlowProps {
  onNavigatePage: (page: PageId) => void;
}

type FlowStage =
  | 'mode_picker'
  | 'confirm_session'
  | 'mode_a_quiz'
  | 'privacy_gate'
  | 'mode_b_quiz'
  | 'results';

type RoundTab = 'float' | 'freeze' | 'reject' | 'withdraw';

const TOTAL_MODE_A_STEPS = 18;
const TOTAL_MODE_B_STEPS = 5;

function summarizeModeAForCloud(modeA: ModeAAnswers): Record<string, string> {
  return {
    maths: modeA.hasClass12Maths || 'yes',
    primary: String(modeA.primarySubject || 'skip'),
    secondary: modeA.secondarySubjects.join(',') || 'none',
    track: String(modeA.degreeTrack || 'all'),
    economics: String(modeA.economicsInterest || 'skip'),
    cds: String(modeA.cdsPreference || 'skip'),
    btechFallback: String(modeA.btechFallback || 'skip'),
    expectedMarks: modeA.expectedMarksBeforeExam.trim() || 'none',
    goal: String(modeA.careerGoal || 'exploring'),
    coding: String(modeA.codingComfort || 'skip'),
    region: String(modeA.preferredRegion || 'Anywhere'),
    homeState: modeA.homeState || '',
    distance: String(modeA.distancePref || 'skip'),
    nirf: String(modeA.nirfImportance || 'skip'),
    mattersMore: String(modeA.mattersMore || 'Equal'),
  };
}

export function CollegeDeciderFlow({
  onNavigatePage,
}: CollegeDeciderFlowProps) {
  const {
    user,
    authReady,
    profileReady,
    subscriptionsLoaded,
    accountStatus,
    hasActiveSubscription,
    openAuthModal,
    refreshSubscriptions,
  } = useFirebase();

  const [accessConfig, setAccessConfig] = useState<DeciderAccessConfig>(DEFAULT_ACCESS_CONFIG);
  const [accessLoaded, setAccessLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void refreshSubscriptions();
    void loadDeciderAccessConfig(true)
      .then((cfg) => {
        if (active) setAccessConfig(cfg);
      })
      .catch(() => {
        if (active) setAccessConfig({ ...DEFAULT_ACCESS_CONFIG });
      })
      .finally(() => {
        if (active) setAccessLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [refreshSubscriptions]);

  const uid = user?.uid ?? null;
  const isSubscriber = hasActiveSubscription('nsicgp_season_2');
  const checkingAccess =
    !authReady || !accessLoaded || (Boolean(user) && (!profileReady || !subscriptionsLoaded));

  const isEligible = useMemo(
    () =>
      canAccessCollegeDecider({
        authReady,
        profileReady,
        subscriptionsLoaded,
        accessLoaded,
        user: user ? { uid: user.uid, emailVerified: user.emailVerified } : null,
        accountStatus,
        isSubscriber,
        accessConfig,
      }),
    [authReady, profileReady, subscriptionsLoaded, accessLoaded, user, accountStatus, isSubscriber, accessConfig]
  );

  const [session, setSession] = useState<DeciderSessionState>(() => {
    if (uid) {
      const draft = loadLocalDeciderDraft(uid);
      if (draft) return draft;
    }
    return createInitialSessionState(user?.displayName?.trim() || '');
  });

  const [stage, setStage] = useState<FlowStage>('mode_picker');
  const [pendingMode, setPendingMode] = useState<DeciderMode | null>(null);
  const [modeAStep, setModeAStep] = useState(0); // 0..17
  const [modeBStep, setModeBStep] = useState(0); // 0..4
  const [stateFilter, setStateFilter] = useState('');

  const [content, setContent] = useState<PremiumDeciderContent | null>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [hasCloudRecord, setHasCloudRecord] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState<string | null>(null);

  // Results UI states
  const [expandedCardIds, setExpandedCardIds] = useState<Record<number, boolean>>({});
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [roundTab, setRoundTab] = useState<RoundTab>('float');
  const [offeredProgramId, setOfferedProgramId] = useState<number>(0);
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfPreview, setPdfPreview] = useState<{ blobUrl: string; filename: string } | null>(null);

  // Pre-fill name if empty
  useEffect(() => {
    if (user?.displayName && !session.modeB.studentName) {
      setSession((prev) => ({
        ...prev,
        modeB: { ...prev.modeB, studentName: user.displayName?.trim() || '' },
      }));
    }
  }, [user?.displayName, session.modeB.studentName]);

  // Save draft to localStorage automatically whenever an eligible signed-in user updates session
  useEffect(() => {
    if (uid && isEligible) {
      saveLocalDeciderDraft(uid, session);
    }
  }, [uid, isEligible, session]);

  // Scroll page back to top when step or stage changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stage, modeAStep, modeBStep, pdfPreview]);

  // Clean up blob URLs on change / unmount
  useEffect(() => {
    return () => {
      if (pdfPreview?.blobUrl) {
        URL.revokeObjectURL(pdfPreview.blobUrl);
      }
    };
  }, [pdfPreview]);

  // Exit PDF preview on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pdfPreview) {
        setPdfPreview(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pdfPreview]);

  // Load Firestore premium content & check if user already has a saved cloud submission
  useEffect(() => {
    if (!isEligible || !uid) {
      setContent(null);
      setHasCloudRecord(false);
      setCloudStatusMsg(null);
      return;
    }
    let active = true;
    setContentLoading(true);
    void Promise.all([
      loadPremiumDeciderContent(true),
      loadMyDeciderSubmission(uid).catch(() => null),
    ])
      .then(([loadedContent, existingSub]) => {
        if (!active) return;
        setContent(loadedContent);
        setHasCloudRecord(Boolean(existingSub));
      })
      .finally(() => {
        if (active) setContentLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isEligible, uid]);

  const evaluation = useMemo(
    () =>
      evaluateCollegeDecider({
        mode: session.mode,
        modeA: session.modeA,
        modeB: session.modeB,
        tagMatrix: content?.tagMatrix,
        customOrderIds: session.customOrderIds,
      }),
    [session.mode, session.modeA, session.modeB, content?.tagMatrix, session.customOrderIds]
  );

  // --- Offer Helper Message (must stay unconditionally above early returns) ---
  const offerHelperResult = useMemo(() => {
    if (!offeredProgramId) return null;
    const offeredIdx = evaluation.activeOrderIds.indexOf(offeredProgramId);
    if (offeredIdx === -1) return null;
    const offeredProg = DECIDER_PROGRAMS.find((p) => p.id === offeredProgramId);
    if (!offeredProg) return null;
    if (offeredIdx === 0) {
      return {
        tone: 'emerald' as const,
        heading: `You got your #1 choice (${offeredProg.name})!`,
        detail:
          'You can choose FREEZE after verifying 2027 dates and paying the Seat Acceptance Fee (SAF), because no preference sits higher than #1.',
      };
    }
    const higherCount = offeredIdx;
    return {
      tone: 'blue' as const,
      heading: `Offered preference #${offeredIdx + 1}: ${offeredProg.name}`,
      detail: `You have ${higherCount} choice${higherCount > 1 ? 's' : ''} ranked above this in your list. Paying SAF and choosing FLOAT keeps this seat safe while trying for #1–#${offeredIdx} in later rounds.`,
    };
  }, [offeredProgramId, evaluation.activeOrderIds]);

  const persistSubmissionIfAgreed = async (nextSession: DeciderSessionState) => {
    if (!uid || !nextSession.saveToCloudAgreed) return;
    const nextEval = evaluateCollegeDecider({
      mode: nextSession.mode,
      modeA: nextSession.modeA,
      modeB: nextSession.modeB,
      tagMatrix: content?.tagMatrix,
      customOrderIds: nextSession.customOrderIds,
    });
    const parsedMarks =
      nextSession.modeB.marks.trim() !== '' && Number.isFinite(Number(nextSession.modeB.marks))
        ? Math.max(0, Math.min(240, Number(nextSession.modeB.marks)))
        : null;
    const parsedExpected =
      nextSession.modeA.expectedMarksBeforeExam.trim() !== '' &&
      Number.isFinite(Number(nextSession.modeA.expectedMarksBeforeExam))
        ? Math.max(0, Math.min(240, Number(nextSession.modeA.expectedMarksBeforeExam)))
        : null;

    setCloudBusy(true);
    try {
      await saveMyDeciderSubmission(uid, {
        studentName: nextSession.modeB.studentName || user?.displayName || 'Aspirant',
        mode: nextSession.mode,
        homeState: nextSession.modeA.homeState,
        hasClass12Maths: nextSession.modeA.hasClass12Maths !== 'no',
        category: nextSession.modeB.category,
        marks: parsedMarks,
        expectedMarks: parsedExpected,
        crlRank: nextSession.modeB.crlRank,
        mattersMore: String(nextSession.modeA.mattersMore || 'Equal'),
        economicsInterest: String(nextSession.modeA.economicsInterest || 'skip'),
        cdsPreference: String(nextSession.modeA.cdsPreference || 'skip'),
        btechFallback: String(nextSession.modeA.btechFallback || 'skip'),
        finalOrderIds: nextEval.activeOrderIds,
        notes: nextSession.modeB.notes,
        modeASummary: summarizeModeAForCloud(nextSession.modeA),
        ratings: nextSession.modeB.ratings,
      });
      setHasCloudRecord(true);
      setCloudStatusMsg('Saved securely to your account.');
    } catch {
      setCloudStatusMsg('Could not sync to cloud right now; your local copy is safe.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleStartChosenMode = (chosen: DeciderMode) => {
    setPendingMode(chosen);
    setStage('confirm_session');
  };

  const handleConfirmSessionStart = () => {
    if (!pendingMode) return;
    void trackEvent('college_decider_started', { mode: pendingMode });
    setSession((prev) => ({ ...prev, mode: pendingMode }));
    if (pendingMode === 'before_exam') {
      setModeAStep(0);
      setStage('mode_a_quiz');
    } else {
      setStage('privacy_gate');
    }
  };

  const handleModeAUpdate = <K extends keyof ModeAAnswers>(key: K, val: ModeAAnswers[K]) => {
    setSession((prev) => ({
      ...prev,
      customOrderIds: null, // Recompute suggested order when answers change
      modeA: { ...prev.modeA, [key]: val },
    }));
  };

  const handleModeBUpdate = <K extends keyof ModeBAnswers>(key: K, val: ModeBAnswers[K]) => {
    setSession((prev) => ({
      ...prev,
      modeB: { ...prev.modeB, [key]: val },
    }));
  };

  const handleFinishModeA = async () => {
    if (!session.modeA.hasClass12Maths) {
      setModeAStep(0);
      return;
    }
    void trackEvent('college_decider_completed', { mode: 'before_exam' });
    setStage('results');
    if (session.saveToCloudAgreed) {
      await persistSubmissionIfAgreed(session);
    }
  };

  const handleFinishModeB = async () => {
    void trackEvent('college_decider_completed', { mode: 'after_exam' });
    setStage('results');
    await persistSubmissionIfAgreed(session);
  };

  const handleMovePreference = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= evaluation.activeOrderIds.length) return;
    const nextOrder = [...evaluation.activeOrderIds];
    const tmp = nextOrder[index];
    nextOrder[index] = nextOrder[targetIdx];
    nextOrder[targetIdx] = tmp;

    const nextSession: DeciderSessionState = {
      ...session,
      customOrderIds: nextOrder,
    };
    setSession(nextSession);
    if (nextSession.saveToCloudAgreed) {
      void persistSubmissionIfAgreed(nextSession);
    }
  };

  const handleResetSuggestedOrder = () => {
    const nextSession: DeciderSessionState = {
      ...session,
      customOrderIds: null,
    };
    setSession(nextSession);
    if (nextSession.saveToCloudAgreed) {
      void persistSubmissionIfAgreed(nextSession);
    }
  };

  const handleDeleteCloudAnswers = async () => {
    if (!uid) return;
    setCloudBusy(true);
    try {
      await deleteMyDeciderSubmission(uid);
      setHasCloudRecord(false);
      setSession((prev) => ({ ...prev, saveToCloudAgreed: false }));
      setCloudStatusMsg('Your saved answers have been deleted from our database.');
    } catch {
      setCloudStatusMsg('Could not delete saved answers right now. Please retry.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCopyOrder = async () => {
    const lines = evaluation.ordered.map((item, idx) => {
      const suffix = !item.eligibleMaths
        ? ' [Needs Class 12 Maths]'
        : item.chanceLabel
          ? ` (${item.chanceLabel})`
          : '';
      return `${idx + 1}. ${item.program.name}${suffix}`;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2200);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handlePreviewPdf = async () => {
    setPdfGenerating(true);
    try {
      const { createDeciderPdfBlobUrl } = await import('./reportGenerator');
      const result = await createDeciderPdfBlobUrl({ session, evaluation, content });
      setPdfPreview(result);
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfGenerating(true);
    try {
      void trackEvent('college_decider_report_downloaded', { format: 'pdf', mode: session.mode });
      const { downloadDeciderPdf } = await import('./reportGenerator');
      await downloadDeciderPdf({ session, evaluation, content });
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleHelpfulVote = (choice: 'yes' | 'partly' | 'no') => {
    setSession((prev) => ({ ...prev, helpfulFeedback: choice }));
    void trackEvent('college_decider_helpful', { response: choice, mode: session.mode });
  };

  const isQuizStage =
    !pdfPreview &&
    (stage === 'confirm_session' ||
      stage === 'mode_a_quiz' ||
      stage === 'privacy_gate' ||
      stage === 'mode_b_quiz');

  const topNavBar = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigatePage('rank-predictor')}
          className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Back to Rank Predictor</span>
        </button>
      </div>

      {isEligible && (
        <div className="flex items-center gap-2">
          {pdfPreview ? (
            <button
              type="button"
              onClick={() => setPdfPreview(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:py-2 rounded-full bg-[#0F171E] hover:bg-zinc-800 text-[11px] sm:text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Results</span>
            </button>
          ) : isQuizStage ? (
            <button
              type="button"
              onClick={() => setStage('mode_picker')}
              className="px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] cursor-pointer whitespace-nowrap"
            >
              Change Mode
            </button>
          ) : (
            stage === 'results' && (
              <button
                type="button"
                onClick={() => setStage('mode_picker')}
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-xs font-semibold text-[#0F171E] cursor-pointer whitespace-nowrap"
              >
                Switch Mode
              </button>
            )
          )}
        </div>
      )}
    </div>
  );

  // --- Verifying Access UI ---
  if (checkingAccess) {
    return (
      <div className="relative min-h-screen bg-[#F4F5F7] text-[#0F171E] pb-16 sm:pb-24 overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[360px] -z-0 bg-[radial-gradient(ellipse_60%_55%_at_18%_0%,rgba(219,234,254,0.65),transparent_70%),radial-gradient(ellipse_55%_50%_at_85%_8%,rgba(224,231,255,0.5),transparent_72%)]"
        />
        <div className="relative z-10 w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 space-y-6">
          {topNavBar}
          <section className="bg-white rounded-[28px] border border-[#E5E7EB] p-8 text-center text-sm text-zinc-600 shadow-[0_14px_36px_-22px_rgba(15,23,42,0.12)]">
            Checking your subscriber access...
          </section>
        </div>
      </div>
    );
  }

  // --- Strict Access Check Gate UI on Standalone Page ---
  if (!isEligible) {
    return (
      <div className="relative min-h-screen bg-[#F4F5F7] text-[#0F171E] pb-16 sm:pb-24 overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-[360px] -z-0 bg-[radial-gradient(ellipse_60%_55%_at_18%_0%,rgba(219,234,254,0.65),transparent_70%),radial-gradient(ellipse_55%_50%_at_85%_8%,rgba(224,231,255,0.5),transparent_72%)]"
        />
        <div className="relative z-10 w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 space-y-6">
          {topNavBar}

          <section className="bg-white rounded-[28px] border border-[#E5E7EB] p-6 sm:p-10 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.16)] space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F4F5F7] border border-[#E2E5EA] text-xs font-bold text-[#0F171E]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Subscriber Feature · Locked</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F171E]">
              This is a subscriber feature
            </h1>

            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed max-w-xl">
              {!user
                ? 'Sign in with your subscriber account to open College Decider & After-Exam Counselling.'
                : !user.emailVerified
                  ? 'Please verify your email address first, or check your verification status on your Account page.'
                  : accountStatus === 'suspended'
                    ? 'Your account status is currently suspended.'
                    : 'College Decider & After-Exam Counselling is unlocked only for active NSICGP Season 2 subscribers promoted by the admin.'}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {!user && (
                <button
                  type="button"
                  onClick={() =>
                    openAuthModal('login', 'Sign in to check your subscriber access for College Decider.')
                  }
                  className="px-6 py-3 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer transition-colors"
                >
                  Sign In
                </button>
              )}
              {user && (
                <button
                  type="button"
                  onClick={() => onNavigatePage('my-account')}
                  className="px-5 py-3 min-h-[46px] rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-sm font-semibold text-[#0F171E] cursor-pointer"
                >
                  Open My Account
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigatePage('subscription')}
                className="inline-flex items-center gap-2 px-6 py-3 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>View Subscription Plans</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  // --- Mode A Quiz Questions Renderer ---
  const renderModeAQuestion = () => {
    const q = modeAStep;
    const progressPct = Math.round(((q + 1) / TOTAL_MODE_A_STEPS) * 100);
    const isLast = q === TOTAL_MODE_A_STEPS - 1;

    const goNext = () => {
      if (q === 0 && !session.modeA.hasClass12Maths) return;
      if (isLast) {
        void handleFinishModeA();
      } else {
        setModeAStep((s) => Math.min(TOTAL_MODE_A_STEPS - 1, s + 1));
      }
    };

    const chipClass = (active: boolean) =>
      `px-3.5 sm:px-4 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[42px] rounded-xl text-sm sm:text-[15px] font-semibold leading-snug transition-colors cursor-pointer text-left ${
        active
          ? 'bg-[#0F171E] text-white'
          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA] hover:border-zinc-400'
      }`;

    const filteredStates = INDIAN_STATES_AND_UTS.filter((st) =>
      st.name.toLowerCase().includes(stateFilter.trim().toLowerCase())
    );

    const parsedExpMarks =
      session.modeA.expectedMarksBeforeExam.trim() !== '' &&
      Number.isFinite(Number(session.modeA.expectedMarksBeforeExam))
        ? Math.max(0, Math.min(240, Number(session.modeA.expectedMarksBeforeExam)))
        : null;
    const expRankPreview =
      parsedExpMarks !== null ? calculateApproximateOverallRank(parsedExpMarks) : null;

    let questionTitle = '';
    let body: React.ReactNode = null;
    let onNone: (() => void) | null = null;
    let onSkip: (() => void) | null = () => {
      if (isLast) void handleFinishModeA();
      else setModeAStep((s) => Math.min(TOTAL_MODE_A_STEPS - 1, s + 1));
    };

    switch (q) {
      case 0:
        questionTitle = 'Did you take Maths in Class 12?';
        onSkip = null;
        onNone = null;
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => handleModeAUpdate('hasClass12Maths', 'yes')}
                className={chipClass(session.modeA.hasClass12Maths === 'yes')}
              >
                Yes, I have Maths
              </button>
              <button
                type="button"
                onClick={() => handleModeAUpdate('hasClass12Maths', 'no')}
                className={chipClass(session.modeA.hasClass12Maths === 'no')}
              >
                No Maths
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              Required: 6 of the 13 IISER options require Class 12 Mathematics.
            </p>
          </div>
        );
        break;

      case 1:
        questionTitle = 'Which subject excites you most?';
        onNone = () => {
          handleModeAUpdate('primarySubject', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {TAG_LABELS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => handleModeAUpdate('primarySubject', t.key)}
                className={chipClass(session.modeA.primarySubject === t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        );
        break;

      case 2:
        questionTitle = 'Any backup subjects you enjoy? (Pick up to 2)';
        onNone = () => {
          handleModeAUpdate('secondarySubjects', []);
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {TAG_LABELS.map((t) => {
              const selected = session.modeA.secondarySubjects.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    if (selected) {
                      handleModeAUpdate(
                        'secondarySubjects',
                        session.modeA.secondarySubjects.filter((x) => x !== t.key)
                      );
                    } else if (session.modeA.secondarySubjects.length < 2) {
                      handleModeAUpdate('secondarySubjects', [
                        ...session.modeA.secondarySubjects,
                        t.key,
                      ]);
                    }
                  }}
                  className={chipClass(selected)}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        );
        break;

      case 3:
        questionTitle = 'Which degree path fits you best?';
        onNone = () => {
          handleModeAUpdate('degreeTrack', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'bs_ms', label: '5-yr BS-MS' },
                { id: 'btech', label: '4-yr B.Tech' },
                { id: 'bs_econ', label: '4-yr BS Econ' },
                { id: 'all', label: 'Open to all' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('degreeTrack', opt.id)}
                className={chipClass(session.modeA.degreeTrack === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 4:
        questionTitle = 'If offered Economics with your core subjects, how keen are you?';
        onNone = () => {
          handleModeAUpdate('economicsInterest', 'no_economics');
          goNext();
        };
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'first_priority', label: 'Economics is my first priority' },
                  { id: 'interested_with_subjects', label: 'Interested alongside science' },
                  { id: 'backup_only', label: 'Keep Economics as backup' },
                  { id: 'no_economics', label: 'Not interested in Economics' },
                ] as { id: EconomicsInterestPref; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeAUpdate('economicsInterest', opt.id)}
                  className={chipClass(session.modeA.economicsInterest === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              Directly shapes where Bhopal BS Economic Sciences &amp; Tirupati BS Econ &amp; Stat sit in your predicted list.
            </p>
          </div>
        );
        break;

      case 5:
        questionTitle = 'Would you prefer Computational & Data Sciences (CDS) tracks?';
        onNone = () => {
          handleModeAUpdate('cdsPreference', 'skip');
          goNext();
        };
        body = (
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'yes_prefer', label: 'Prefer CDS / Data' },
                { id: 'open_mix', label: 'Open to CDS & Pure Science' },
                { id: 'no_pure_science', label: 'Prefer pure BS-MS' },
              ] as { id: CdsPreference; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('cdsPreference', opt.id)}
                className={chipClass(session.modeA.cdsPreference === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 6:
        questionTitle =
          'If you get IISER Bhopal B.Tech in a branch you did NOT want, what would you do?';
        onNone = () => {
          handleModeAUpdate('btechFallback', 'skip');
          goNext();
        };
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'take_btech_any', label: 'Still take Bhopal B.Tech' },
                  { id: 'prefer_bsms_instead', label: 'Take BS-MS instead' },
                  { id: 'only_desired_branch', label: 'Only want my exact branch' },
                ] as { id: BtechFallbackPref; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeAUpdate('btechFallback', opt.id)}
                  className={chipClass(session.modeA.btechFallback === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              Decides how high Bhopal B.Tech (EECS / DSE / Chemical Engg) ranks against 5-year BS-MS options.
            </p>
          </div>
        );
        break;

      case 7:
        questionTitle = 'Your Name & Expected Marks out of 240 (Before Exam)';
        onNone = null;
        body = (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Student Name (printed big on PDF report)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={session.modeB.studentName}
                  onChange={(e) => handleModeBUpdate('studentName', e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-semibold text-[#0F171E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Expected Marks out of 240 (Optional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={0.5}
                  value={session.modeA.expectedMarksBeforeExam}
                  onChange={(e) => handleModeAUpdate('expectedMarksBeforeExam', e.target.value)}
                  placeholder="e.g. 155"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-base font-bold text-[#0F171E] tabular-nums"
                />
              </div>
            </div>

            {expRankPreview && (
              <div className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 py-2.5 text-xs sm:text-sm text-[#0F171E]">
                Website preview CRL range at {parsedExpMarks}/240:{' '}
                <strong className="font-bold">{expRankPreview.estimateText}</strong>
                <span className="block text-[11px] text-zinc-500 mt-0.5">
                  Downloadable PDF shows &ldquo;Expected marks as reported by student&rdquo; only — no expected rank is printed.
                </span>
              </div>
            )}
          </div>
        );
        break;

      case 8:
        questionTitle = 'After graduation, what sounds most exciting?';
        onNone = () => {
          handleModeAUpdate('careerGoal', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'research_phd', label: 'Research & PhD' },
                { id: 'tech_data', label: 'Tech & Data' },
                { id: 'finance_policy', label: 'Finance & Policy' },
                { id: 'exploring', label: 'Still exploring' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('careerGoal', opt.id)}
                className={chipClass(session.modeA.careerGoal === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 9:
        questionTitle = 'How do you feel about coding & programming?';
        onNone = () => {
          handleModeAUpdate('codingComfort', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'love', label: 'Love coding' },
                { id: 'learn', label: 'Want to learn' },
                { id: 'basic', label: 'Basic only' },
                { id: 'lab', label: 'Prefer lab work' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('codingComfort', opt.id)}
                className={chipClass(session.modeA.codingComfort === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 10:
        questionTitle = 'Which campus vibe feels most like you?';
        onNone = () => {
          handleModeAUpdate('campusSetting', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'legacy', label: 'Old research campus' },
                { id: 'tech_growth', label: 'Tech-driven hub' },
                { id: 'scenic_quiet', label: 'Quiet & scenic' },
                { id: 'no_pref', label: 'No preference' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('campusSetting', opt.id)}
                className={chipClass(session.modeA.campusSetting === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 11:
        questionTitle = 'Which region of India do you lean toward?';
        onNone = () => {
          handleModeAUpdate('preferredRegion', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'North', label: 'North India' },
                { id: 'East', label: 'East India' },
                { id: 'West', label: 'West India' },
                { id: 'Central', label: 'Central India' },
                { id: 'South', label: 'South India' },
                { id: 'Anywhere', label: 'Anywhere' },
              ] as { id: RegionName | 'Anywhere'; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('preferredRegion', opt.id)}
                className={chipClass(session.modeA.preferredRegion === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 12:
        questionTitle = 'Which Indian state or UT are you from?';
        onNone = () => {
          handleModeAUpdate('homeState', '');
          goNext();
        };
        body = (
          <div className="space-y-2.5">
            <input
              type="text"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              placeholder="Search your state or UT..."
              className="w-full sm:max-w-sm min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-medium text-[#0F171E] focus:outline-none focus:border-[#0F171E]"
            />
            <div className="flex flex-wrap gap-1.5 max-h-[165px] sm:max-h-[205px] overflow-y-auto pr-1">
              {filteredStates.map((st) => (
                <button
                  key={st.name}
                  type="button"
                  onClick={() => handleModeAUpdate('homeState', st.name)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                    session.modeA.homeState === st.name
                      ? 'bg-[#0F171E] text-white'
                      : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA] hover:border-zinc-400'
                  }`}
                >
                  {st.name}
                </button>
              ))}
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-500">
              Used only for travel proximity fit. Living in a state gives no admission advantage.
            </p>
          </div>
        );
        break;

      case 13:
        questionTitle = 'How close to home would you like to study?';
        onNone = () => {
          handleModeAUpdate('distancePref', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'same_state', label: 'Same state' },
                { id: 'nearby_state', label: 'Nearby state' },
                { id: 'anywhere', label: 'Anywhere India' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('distancePref', opt.id)}
                className={chipClass(session.modeA.distancePref === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 14:
        questionTitle = 'What climate suits you best?';
        onNone = () => {
          handleModeAUpdate('weatherPref', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'cool_winter', label: 'Cool winters' },
                { id: 'coastal_humid', label: 'Coastal & humid' },
                { id: 'warm_dry', label: 'Warm & dry' },
                { id: 'adjust', label: 'Adjust anywhere' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('weatherPref', opt.id)}
                className={chipClass(session.modeA.weatherPref === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 15:
        questionTitle = 'How important are NIRF rankings for you?';
        onNone = () => {
          handleModeAUpdate('nirfImportance', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {[
              { v: 1, label: '1 · Not important' },
              { v: 2, label: '2 · Slightly' },
              { v: 3, label: '3 · Moderate' },
              { v: 4, label: '4 · Important' },
              { v: 5, label: '5 · Very high' },
            ].map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => handleModeAUpdate('nirfImportance', opt.v)}
                className={chipClass(session.modeA.nirfImportance === opt.v)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 16:
        questionTitle = 'Do you prefer older campuses or fast-growing newer ones?';
        onNone = () => {
          handleModeAUpdate('campusAgePref', 'none');
          goNext();
        };
        body = (
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'settled', label: 'Settled legacy' },
                { id: 'balanced', label: 'Balanced mix' },
                { id: 'newer', label: 'Newer & agile' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeAUpdate('campusAgePref', opt.id)}
                className={chipClass(session.modeA.campusAgePref === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        );
        break;

      case 17:
      default:
        questionTitle = 'When choosing, what matters more to you?';
        onNone = () => {
          handleModeAUpdate('mattersMore', 'Equal');
          void handleFinishModeA();
        };
        body = (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(['Branch', 'Institute', 'Home', 'Equal'] as MattersMoreOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleModeAUpdate('mattersMore', opt)}
                className={chipClass(session.modeA.mattersMore === opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        );
        break;
    }

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-3.5 sm:gap-4">
        <div className="shrink-0 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>
                Mode A · Question {q + 1} of {TOTAL_MODE_A_STEPS}
              </span>
              <span className="tabular-nums">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#ECEEF1] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F171E] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <h2 className="font-display text-lg sm:text-[22px] font-bold text-[#0F171E] leading-snug">
            {questionTitle}
          </h2>
        </div>

        <div className="flex-1 min-h-0 md:overflow-y-auto md:pr-1">{body}</div>

        <div className="shrink-0 pt-3 border-t border-[#ECEEF1] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          {(onNone || onSkip) && (
            <div className="flex flex-wrap items-center gap-1.5 sm:order-2">
              {onNone && (
                <button
                  type="button"
                  onClick={onNone}
                  className="px-3.5 py-1.5 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs sm:text-sm font-semibold text-zinc-700 cursor-pointer"
                >
                  None of these
                </button>
              )}
              {onSkip && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold text-zinc-500 hover:text-[#0F171E] cursor-pointer"
                >
                  Skip
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2.5 w-full sm:w-auto sm:flex-1 sm:order-1">
            <button
              type="button"
              onClick={() => {
                if (q === 0) setStage('mode_picker');
                else setModeAStep((s) => Math.max(0, s - 1));
              }}
              className="flex-1 sm:flex-none px-5 py-2.5 min-h-[44px] rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-sm font-semibold text-zinc-700 cursor-pointer text-center"
            >
              Back
            </button>

            <button
              type="button"
              disabled={q === 0 && !session.modeA.hasClass12Maths}
              onClick={goNext}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              <span>{isLast ? 'See Predicted Order' : 'Next'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // --- Mode B 5-Step Counselling Renderer ---
  const renderModeBStep = () => {
    const s = modeBStep;
    const pct = Math.round(((s + 1) / TOTAL_MODE_B_STEPS) * 100);
    const liveMarksNum =
      session.modeB.marks.trim() !== '' && Number.isFinite(Number(session.modeB.marks))
        ? Math.max(0, Math.min(240, Number(session.modeB.marks)))
        : null;
    const liveRank =
      liveMarksNum !== null ? calculateApproximateOverallRank(liveMarksNum) : null;

    const stepTitles = [
      'Student Details & Category',
      'Exact Exam Marks & Priority Balance',
      'Special Courses & B.Tech Branch Choices',
      'Rate Your Subject Interests (1 to 5)',
      'Questions or Notes for Your Report',
    ];

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-3.5 sm:gap-4">
        <div className="shrink-0 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
              <span>
                After-Exam Step {s + 1} of {TOTAL_MODE_B_STEPS}
              </span>
              <span className="tabular-nums">{pct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#ECEEF1] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F171E] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <h2 className="font-display text-lg sm:text-[22px] font-bold text-[#0F171E] leading-snug">
            {stepTitles[s]}
          </h2>
        </div>

        <div className="flex-1 min-h-0 md:overflow-y-auto md:pr-1">
          {s === 0 && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Student Name (printed big on report)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={session.modeB.studentName}
                    onChange={(e) => handleModeBUpdate('studentName', e.target.value)}
                    placeholder="Your full name"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-semibold text-[#0F171E]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Home State / UT
                  </label>
                  <select
                    value={session.modeA.homeState}
                    onChange={(e) => handleModeAUpdate('homeState', e.target.value)}
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-semibold text-[#0F171E]"
                  >
                    <option value="">Select state / UT</option>
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st.name} value={st.name}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-3.5 items-start">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-zinc-700">
                    Class 12 Maths?
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleModeAUpdate('hasClass12Maths', 'yes')}
                      className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold cursor-pointer ${
                        session.modeA.hasClass12Maths === 'yes'
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeAUpdate('hasClass12Maths', 'no')}
                      className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold cursor-pointer ${
                        session.modeA.hasClass12Maths === 'no'
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      No
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-zinc-700">Category</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['General', 'OBC-NCL', 'SC', 'ST', 'EWS', 'PwD', 'KM'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleModeBUpdate('category', cat)}
                        className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                          session.modeB.category === cat
                            ? 'bg-[#0F171E] text-white'
                            : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {s === 1 && (
            <div className="space-y-3.5">
              <p className="text-xs text-zinc-500">
                Enter your exact IAT exam marks out of 240. Marks never push a college down in your preference order.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Exact Marks Scored (0–240)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={0.5}
                    value={session.modeB.marks}
                    onChange={(e) => handleModeBUpdate('marks', e.target.value)}
                    placeholder="e.g. 142"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-base font-bold text-[#0F171E] tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Overall CRL Rank (if out)
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={session.modeB.crlRank}
                    onChange={(e) => handleModeBUpdate('crlRank', e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-semibold text-[#0F171E] tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-zinc-700">
                    Category Rank (if out)
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={session.modeB.categoryRank}
                    onChange={(e) => handleModeBUpdate('categoryRank', e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-semibold text-[#0F171E] tabular-nums"
                  />
                </div>
              </div>

              {liveRank && (
                <div className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 py-2 text-xs sm:text-sm text-[#0F171E]">
                  Website CRL estimate from {liveMarksNum} marks:{' '}
                  <strong className="font-bold">{liveRank.estimateText}</strong>
                  <span className="block text-[11px] text-zinc-500 mt-0.5">
                    Shown on website only — downloadable PDF prints your exact marks scored, not expected rank.
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-zinc-700">
                  What matters more in your preference order?
                </span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  {(['Branch', 'Institute', 'Home', 'Equal'] as MattersMoreOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleModeAUpdate('mattersMore', opt)}
                      className={`px-4 py-2 min-h-[40px] rounded-xl text-sm font-semibold cursor-pointer ${
                        session.modeA.mattersMore === opt
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {s === 2 && (
            <div className="space-y-2.5">
              <p className="text-xs text-zinc-500">
                We predict all 13 IISER options directly from these choices — no manual college list needed.
              </p>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#ECEEF1] p-2.5 sm:p-3 space-y-1.5">
                <span className="block text-xs font-semibold text-zinc-700">
                  1. If offered Economics with your core subjects, how keen are you?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'first_priority', label: 'First priority' },
                      { id: 'interested_with_subjects', label: 'Interested with science' },
                      { id: 'backup_only', label: 'Backup only' },
                      { id: 'no_economics', label: 'No Economics' },
                    ] as { id: EconomicsInterestPref; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleModeAUpdate('economicsInterest', opt.id)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs sm:text-[13px] font-semibold cursor-pointer ${
                        session.modeA.economicsInterest === opt.id
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-white text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#ECEEF1] p-2.5 sm:p-3 space-y-1.5">
                <span className="block text-xs font-semibold text-zinc-700">
                  2. Computational &amp; Data Sciences (CDS) specialization?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'yes_prefer', label: 'Prefer CDS / Data' },
                      { id: 'open_mix', label: 'Open to both' },
                      { id: 'no_pure_science', label: 'Prefer pure BS-MS' },
                    ] as { id: CdsPreference; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleModeAUpdate('cdsPreference', opt.id)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs sm:text-[13px] font-semibold cursor-pointer ${
                        session.modeA.cdsPreference === opt.id
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-white text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#ECEEF1] p-2.5 sm:p-3 space-y-1.5">
                <span className="block text-xs font-semibold text-zinc-700">
                  3. If allotted IISER Bhopal B.Tech in a branch you did NOT want (e.g. ChemE):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'take_btech_any', label: 'Still take Bhopal B.Tech' },
                      { id: 'prefer_bsms_instead', label: 'Prefer BS-MS instead' },
                      { id: 'only_desired_branch', label: 'Only want exact B.Tech branch' },
                    ] as { id: BtechFallbackPref; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleModeAUpdate('btechFallback', opt.id)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs sm:text-[13px] font-semibold cursor-pointer ${
                        session.modeA.btechFallback === opt.id
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-white text-[#0F171E] border border-[#E2E5EA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {s === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TAG_LABELS.map(({ key, label }) => {
                const val = session.modeB.ratings[key] ?? 3;
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-[#0F171E] min-w-0 truncate">
                      {label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() =>
                            handleModeBUpdate('ratings', {
                              ...session.modeB.ratings,
                              [key]: num,
                            } as Record<TagKey, number>)
                          }
                          className={`w-7 h-8 sm:w-8 sm:h-8 rounded-lg text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                            val === num
                              ? 'bg-[#0F171E] text-white'
                              : 'bg-white text-zinc-700 border border-[#DFE3E8]'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {s === 4 && (
            <div className="space-y-2.5">
              <p className="text-xs sm:text-sm text-zinc-500">
                Write any specific doubt or family preference. This prints directly onto your PDF report as-is.
              </p>
              <textarea
                rows={3}
                maxLength={600}
                value={session.modeB.notes}
                onChange={(e) => handleModeBUpdate('notes', e.target.value)}
                placeholder="e.g. Confused between Kolkata CDS and Bhopal B.Tech DSE..."
                className="w-full rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] p-3.5 text-sm sm:text-base text-[#0F171E] focus:outline-none focus:border-[#0F171E]"
              />
              <div className="text-right text-xs text-zinc-400 tabular-nums">
                {session.modeB.notes.length} / 600
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 pt-3 border-t border-[#ECEEF1] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (s === 0) setStage('mode_picker');
              else setModeBStep((n) => Math.max(0, n - 1));
            }}
            className="flex-1 sm:flex-none px-5 py-2.5 min-h-[44px] rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-sm font-semibold text-zinc-700 cursor-pointer text-center"
          >
            Back
          </button>

          <button
            type="button"
            onClick={() => {
              if (s < TOTAL_MODE_B_STEPS - 1) setModeBStep((n) => n + 1);
              else void handleFinishModeB();
            }}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer"
          >
            <span>{s === TOTAL_MODE_B_STEPS - 1 ? 'See Counselling Plan' : 'Next'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`relative bg-[#F4F5F7] text-[#0F171E] overflow-x-clip ${
        isQuizStage ? 'min-h-[calc(100dvh-76px)] pb-5 sm:pb-6' : 'min-h-screen pb-16 sm:pb-24'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[360px] -z-0 bg-[radial-gradient(ellipse_60%_55%_at_18%_0%,rgba(219,234,254,0.65),transparent_70%),radial-gradient(ellipse_55%_50%_at_85%_8%,rgba(224,231,255,0.5),transparent_72%)]"
      />
      <div
        className={`relative z-10 w-full max-w-[920px] mx-auto px-3 sm:px-6 lg:px-8 ${
          isQuizStage ? 'pt-2.5 sm:pt-3.5 space-y-2.5 sm:space-y-3' : 'pt-6 sm:pt-10 space-y-6'
        }`}
      >
        {/* Top-left Home & Rank Predictor navigation buttons */}
        {topNavBar}

        {/* Standalone Header (hidden once the quiz starts so desktop fits on one screen) */}
        {!isQuizStage && (
          <header className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#0F171E] text-white text-xs font-bold">
                IATX Edge
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                Subscriber Access Active
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#0F171E] leading-tight">
              {pdfPreview ? 'PDF Report Preview' : 'College Decider & Counselling'}
            </h1>
            <p className="text-sm sm:text-[15px] text-zinc-600 max-w-2xl leading-relaxed">
              Predict your 1–13 IISER preference order purely from your academic interests and exam marks, with official guidance and a downloadable PDF report.
            </p>
          </header>
        )}

        {/* Main Standalone Card (contained cleanly on 1 desktop viewport during quiz, flows on results) */}
        <section
          className={`bg-white border border-[#E5E7EB] shadow-[0_16px_40px_-24px_rgba(15,23,42,0.14)] ${
            isQuizStage
              ? 'rounded-[22px] sm:rounded-[26px] p-4 sm:p-5 lg:p-6 md:max-h-[calc(100dvh-146px)] flex flex-col'
              : 'rounded-[28px] p-5 sm:p-8 space-y-6'
          }`}
        >
          {/* PDF PREVIEW FULL-PAGE STATE */}
          {pdfPreview ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-zinc-600">
                  Previewing <strong>{pdfPreview.filename}</strong>. Ready to download or go back to edit.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPdfPreview(null)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs sm:text-sm font-semibold text-[#0F171E] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back to Results</span>
                  </button>
                  <button
                    type="button"
                    disabled={pdfGenerating}
                    onClick={() => void handleDownloadPdf()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>
              <iframe
                src={pdfPreview.blobUrl}
                title="College Decider PDF Preview"
                className="w-full h-[76vh] min-h-[540px] rounded-2xl border border-[#DFE3E8] bg-zinc-100"
              />
            </div>
          ) : (
            <>
              {/* STAGE 1: MODE PICKER */}
              {stage === 'mode_picker' && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#0F171E]">
                      Choose where you are right now
                    </h2>
                    <p className="text-sm text-zinc-600">
                      We predict all 13 IISER options purely from your answers — no college picks required. Marks only add separate chance labels.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => handleStartChosenMode('before_exam')}
                      className="text-left rounded-[24px] p-5 sm:p-6 bg-[#F4F5F7] hover:bg-[#ECEEF2] border border-[#DFE3E8] space-y-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-block px-3 py-1 rounded-full bg-white text-xs font-bold text-[#0F171E]">
                        Mode A · Interest Quiz
                      </span>
                      <h3 className="font-display text-xl font-bold text-[#0F171E]">Before Exam</h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">
                        Simple subject, Economics, CDS &amp; B.Tech preference questions plus optional expected marks out of 240.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartChosenMode('after_exam')}
                      className="text-left rounded-[24px] p-5 sm:p-6 bg-[#0F171E] hover:bg-zinc-900 text-white space-y-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-bold text-white">
                        Mode B · Counselling
                      </span>
                      <h3 className="font-display text-xl font-bold">After Exam</h3>
                      <p className="text-sm text-zinc-300 leading-relaxed">
                        Enter your exact exam marks, category, Economics/B.Tech trade-offs, get chance labels, and download your PDF.
                      </p>
                    </button>
                  </div>

                  {session.modeA.hasClass12Maths && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3">
                      <span className="text-xs sm:text-sm text-zinc-700 font-medium">
                        You already have saved answers in this session.
                      </span>
                      <button
                        type="button"
                        onClick={() => setStage('results')}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0F171E] hover:underline cursor-pointer"
                      >
                        <span>Jump to your predicted order</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* STAGE 2: START CONFIRMATION */}
              {stage === 'confirm_session' && (
                <div className="py-4 space-y-5 max-w-lg">
                  <h2 className="font-display text-2xl font-bold text-[#0F171E]">
                    Start your mentoring session?
                  </h2>
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    {pendingMode === 'after_exam'
                      ? 'We will walk through 5 quick steps for After-Exam Counselling, reusing any answers you already entered.'
                      : 'We will go through simple one-question screens to predict your personal IISER preference order.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleConfirmSessionStart}
                      className="px-6 py-3 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer"
                    >
                      Start
                    </button>
                    <button
                      type="button"
                      onClick={() => setStage('mode_picker')}
                      className="px-5 py-3 min-h-[46px] rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-sm font-semibold text-zinc-800 cursor-pointer"
                    >
                      Not now
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 3: MODE A QUIZ */}
              {stage === 'mode_a_quiz' && renderModeAQuestion()}

              {/* STAGE 4: PRIVACY NOTICE BEFORE MODE B */}
              {stage === 'privacy_gate' && (
                <div className="space-y-5 max-w-2xl">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Privacy &amp; Consent</span>
                  </div>

                  <h2 className="font-display text-2xl font-bold text-[#0F171E]">
                    Before we begin After-Exam Counselling
                  </h2>

                  <p className="text-base text-zinc-700 leading-relaxed bg-[#F4F5F7] border border-[#E2E5EA] rounded-2xl p-5">
                    We do save your answers to prepare your guidance. Only you and the admin can see them. If you are under 18, ask a parent before continuing.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSession((prev) => ({ ...prev, saveToCloudAgreed: true }));
                        setModeBStep(0);
                        setStage('mode_b_quiz');
                      }}
                      className="px-6 py-3 min-h-[46px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer"
                    >
                      I agree &amp; save
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSession((prev) => ({ ...prev, saveToCloudAgreed: false }));
                        setModeBStep(0);
                        setStage('mode_b_quiz');
                      }}
                      className="px-5 py-3 min-h-[46px] rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-sm font-semibold text-zinc-800 cursor-pointer"
                    >
                      Continue without saving
                    </button>
                  </div>
                </div>
              )}

              {/* STAGE 5: MODE B QUIZ */}
              {stage === 'mode_b_quiz' && renderModeBStep()}

              {/* STAGE 6: RESULTS & COUNSELLING HELPER */}
              {stage === 'results' && (
                <div className="space-y-7">
                  {/* 1. Name + Subscriber Badge + Reported/Exam Marks + Quick Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] p-4 sm:p-5">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E]">
                          {session.modeB.studentName.trim() ||
                            user?.displayName ||
                            'IAT 2027 Aspirant'}
                        </h2>
                        <span className="px-3 py-1 rounded-full bg-[#0F171E] text-white text-xs font-bold">
                          Subscriber
                        </span>
                        <span className="px-3 py-1 rounded-full bg-white border border-[#DFE3E8] text-xs font-semibold text-zinc-700">
                          {session.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-zinc-700">
                        {session.mode === 'before_exam'
                          ? session.modeA.expectedMarksBeforeExam.trim()
                            ? `Expected marks (as reported): ${session.modeA.expectedMarksBeforeExam.trim()} / 240`
                            : 'Expected marks: Not reported'
                          : session.modeB.marks.trim()
                            ? `Exact marks scored: ${session.modeB.marks.trim()} / 240`
                            : 'Exact marks scored: Not entered'}
                      </p>

                      {cloudStatusMsg && (
                        <p className="text-xs text-zinc-600">{cloudStatusMsg}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (session.mode === 'after_exam') {
                            setModeBStep(0);
                            setStage('mode_b_quiz');
                          } else {
                            setModeAStep(0);
                            setStage('mode_a_quiz');
                          }
                        }}
                        className="px-3.5 py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-xs font-semibold text-[#0F171E] cursor-pointer"
                      >
                        Edit Answers
                      </button>

                      {hasCloudRecord && (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => void handleDeleteCloudAnswers()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-50 border border-red-200 hover:bg-red-100 text-xs font-semibold text-red-700 cursor-pointer disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete my answers</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 2. "What we noticed" */}
                  <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 space-y-3">
                    <h3 className="font-display text-lg font-bold text-[#0F171E]">
                      What we noticed
                    </h3>
                    <ul className="space-y-2 text-sm text-zinc-700">
                      {evaluation.notices.map((line, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2
                            className="w-4 h-4 text-[#0F171E] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                      {evaluation.nirfReminder && (
                        <li className="flex items-start gap-2 text-blue-900 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                          <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            You rated rankings high — check the latest list directly at{' '}
                            <a
                              href="https://nirfindia.org"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline font-semibold"
                            >
                              nirfindia.org
                            </a>
                            .
                          </span>
                        </li>
                      )}
                    </ul>
                  </div>

                  {/* 3. Predicted Preference Order 1-13 + Expandable College Cards */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-[#0F171E]">
                          Predicted Preference Order (1–13)
                        </h3>
                        <p className="text-xs text-zinc-500">
                          Predicted automatically from your choices. Use Up / Down to fine-tune or expand any card for full details.
                        </p>
                      </div>
                      {session.customOrderIds && (
                        <button
                          type="button"
                          onClick={handleResetSuggestedOrder}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-xs font-semibold text-[#0F171E] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset to predicted</span>
                        </button>
                      )}
                    </div>

                    {contentLoading && (
                      <div className="rounded-2xl bg-[#F4F5F7] p-4 text-xs text-zinc-600">
                        Loading your guidance cards...
                      </div>
                    )}

                    {!contentLoading && !content && (
                      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-900">
                        Mentor card notes have not been published yet. Your predicted preference ranking and fit scores still work below.
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {evaluation.ordered.map((item, idx) => {
                        const isExpanded = Boolean(expandedCardIds[item.program.id]);
                        const cardDetails = content?.programCards?.[item.program.id];

                        const chanceBadgeClass =
                          item.chanceLabel === 'Likely'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : item.chanceLabel === 'Borderline'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : item.chanceLabel === 'Unlikely'
                                ? 'bg-zinc-100 border-zinc-300 text-zinc-700'
                                : 'bg-slate-100 border-slate-300 text-slate-700';

                        return (
                          <div
                            key={item.program.id}
                            className={`rounded-2xl border overflow-hidden transition-colors ${
                              !item.eligibleMaths
                                ? 'bg-amber-50/40 border-amber-200'
                                : 'bg-white border-[#E5E7EB]'
                            }`}
                          >
                            <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedCardIds((prev) => ({
                                    ...prev,
                                    [item.program.id]: !prev[item.program.id],
                                  }))
                                }
                                className="flex-1 min-w-[200px] text-left flex items-center gap-3 cursor-pointer"
                              >
                                <span className="w-8 h-8 rounded-full bg-[#0F171E] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                                  {idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <span className="font-display text-sm sm:text-base font-bold text-[#0F171E] block">
                                    {item.program.name}
                                  </span>
                                  <span className="text-xs text-zinc-500 block">
                                    {item.program.state} · {item.program.region} India
                                    {item.eligibleMaths ? ` · ${item.confidencePct}% fit` : ''}
                                  </span>
                                </div>
                              </button>

                              <div className="flex items-center gap-2 shrink-0">
                                {!item.eligibleMaths ? (
                                  <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-900">
                                    Needs Class 12 Maths
                                  </span>
                                ) : (
                                  item.chanceLabel && (
                                    <span
                                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${chanceBadgeClass}`}
                                    >
                                      {item.chanceLabel}
                                    </span>
                                  )
                                )}

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMovePreference(idx, -1)}
                                    aria-label={`Move ${item.program.name} up`}
                                    className="w-8 h-8 rounded-lg bg-[#F4F5F7] hover:bg-zinc-200 disabled:opacity-35 flex items-center justify-center text-[#0F171E] cursor-pointer"
                                  >
                                    <ArrowUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === evaluation.ordered.length - 1}
                                    onClick={() => handleMovePreference(idx, 1)}
                                    aria-label={`Move ${item.program.name} down`}
                                    className="w-8 h-8 rounded-lg bg-[#F4F5F7] hover:bg-zinc-200 disabled:opacity-35 flex items-center justify-center text-[#0F171E] cursor-pointer"
                                  >
                                    <ArrowDown className="w-4 h-4" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCardIds((prev) => ({
                                      ...prev,
                                      [item.program.id]: !prev[item.program.id],
                                    }))
                                  }
                                  aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                                  className="w-8 h-8 rounded-lg hover:bg-[#F4F5F7] flex items-center justify-center text-zinc-600 cursor-pointer"
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="px-4 py-4 border-t border-[#ECEEF1] bg-[#FAFAFB] space-y-3 text-xs sm:text-sm">
                                <div className="space-y-1">
                                  <span className="font-bold text-[#0F171E] block">Why this rank</span>
                                  <ul className="space-y-1 text-zinc-700 list-disc pl-4">
                                    {item.reasons.map((r, rIdx) => (
                                      <li key={rIdx}>{r}</li>
                                    ))}
                                  </ul>
                                </div>

                                {item.chanceDetail && (
                                  <div className="rounded-xl bg-white border border-[#E2E5EA] p-3 text-xs text-zinc-700 space-y-1">
                                    <div>
                                      <strong className="text-[#0F171E]">Chance note:</strong>{' '}
                                      {item.chanceDetail}
                                    </div>
                                    <div className="text-zinc-500">
                                      Living in a state gives no admission advantage.
                                    </div>
                                  </div>
                                )}

                                {cardDetails ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1">
                                      <span className="font-bold text-[#0F171E] block">
                                        What it offers
                                      </span>
                                      <p className="text-zinc-700 leading-relaxed">
                                        {cardDetails.whatItOffers}
                                      </p>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1">
                                      <span className="font-bold text-[#0F171E] block">
                                        Research areas
                                      </span>
                                      <ul className="list-disc pl-4 text-zinc-700 space-y-0.5">
                                        {cardDetails.researchAreas.map((area, aIdx) => (
                                          <li key={aIdx}>{area}</li>
                                        ))}
                                      </ul>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1">
                                      <span className="font-bold text-[#0F171E] block">
                                        Good for
                                      </span>
                                      <p className="text-zinc-700 leading-relaxed">
                                        {cardDetails.goodFor}
                                      </p>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#E5E7EB] p-3 space-y-1">
                                      <span className="font-bold text-[#0F171E] block">
                                        Check before choosing
                                      </span>
                                      <p className="text-zinc-700 leading-relaxed">
                                        {cardDetails.checkBeforeChoosing}
                                      </p>
                                      {cardDetails.campusTip && (
                                        <p className="text-zinc-500 pt-1">{cardDetails.campusTip}</p>
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <p className="text-xs text-zinc-500">
                                    Detailed college card prose will appear once published by the admin.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Next Steps + Mode B After-Exam Counselling Helper */}
                  <div className="rounded-[24px] bg-[#F4F5F7] border border-[#E2E5EA] p-5 sm:p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F171E]">
                          Next Steps {session.mode === 'after_exam' ? '& Counselling Helper' : ''}
                        </h3>
                        <p className="text-xs text-zinc-600">
                          Estimate, not a guarantee. Living in a state gives no admission advantage.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyOrder()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-xs font-semibold text-[#0F171E] cursor-pointer"
                      >
                        {copiedOrder ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Copied 1–13 Order</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy my order</span>
                          </>
                        )}
                      </button>
                    </div>

                    {session.mode === 'after_exam' && (
                      <div className="space-y-5">
                        {!content?.verified2027 ? (
                          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
                            <AlertCircle
                              className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-1">
                              <span className="text-sm font-bold text-amber-900 block">
                                2027 rules not yet confirmed
                              </span>
                              <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">
                                {content?.unverifiedBannerText ||
                                  '2027 official round rules, Seat Acceptance Fee figures, and round dates have not been verified yet. Action verdicts are hidden until confirmed on iiseradmission.in.'}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-5">
                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                              <span className="text-sm font-bold text-[#0F171E] block">
                                Round Decision Guide
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {(
                                  [
                                    { id: 'float', label: 'Float' },
                                    { id: 'freeze', label: 'Freeze' },
                                    { id: 'reject', label: 'Reject' },
                                    { id: 'withdraw', label: 'Withdraw' },
                                  ] as { id: RoundTab; label: string }[]
                                ).map((rt) => (
                                  <button
                                    key={rt.id}
                                    type="button"
                                    onClick={() => setRoundTab(rt.id)}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                                      roundTab === rt.id
                                        ? 'bg-[#0F171E] text-white'
                                        : 'bg-[#F4F5F7] text-zinc-700'
                                    }`}
                                  >
                                    {rt.label}
                                  </button>
                                ))}
                              </div>
                              <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                                {roundTab === 'float' && content.counselling.floatGuide}
                                {roundTab === 'freeze' && content.counselling.freezeGuide}
                                {roundTab === 'reject' && content.counselling.rejectGuide}
                                {roundTab === 'withdraw' && content.counselling.withdrawGuide}
                              </p>
                            </div>

                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                              <label
                                htmlFor="offer-helper-select"
                                className="text-sm font-bold text-[#0F171E] block"
                              >
                                Offer Helper — I got:
                              </label>
                              <select
                                id="offer-helper-select"
                                value={offeredProgramId}
                                onChange={(e) => setOfferedProgramId(Number(e.target.value))}
                                className="w-full max-w-md min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 text-sm font-semibold text-[#0F171E]"
                              >
                                <option value={0}>Select your allotted programme...</option>
                                {evaluation.ordered.map((item, idx) => (
                                  <option key={item.program.id} value={item.program.id}>
                                    #{idx + 1} · {item.program.name}
                                  </option>
                                ))}
                              </select>

                              {offerHelperResult && (
                                <div
                                  className={`rounded-xl p-3.5 text-xs sm:text-sm border ${
                                    offerHelperResult.tone === 'emerald'
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                      : 'bg-blue-50 border-blue-200 text-blue-900'
                                  }`}
                                >
                                  <strong className="block mb-1">{offerHelperResult.heading}</strong>
                                  <span>{offerHelperResult.detail}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {content && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-2.5">
                              <span className="text-sm font-bold text-[#0F171E] block">
                                Document Checklist
                              </span>
                              <div className="space-y-1.5">
                                {content.counselling.documentChecklist.map((docText, i) => (
                                  <label
                                    key={i}
                                    className="flex items-start gap-2 text-xs text-zinc-700 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(checkedDocs[i])}
                                      onChange={() =>
                                        setCheckedDocs((prev) => ({ ...prev, [i]: !prev[i] }))
                                      }
                                      className="mt-0.5 accent-blue-600"
                                    />
                                    <span
                                      className={checkedDocs[i] ? 'line-through text-zinc-400' : ''}
                                    >
                                      {docText}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            </div>

                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-4 space-y-3">
                              <div className="space-y-1">
                                <span className="text-sm font-bold text-[#0F171E] block">
                                  Seat Acceptance Fee Note
                                </span>
                                <p className="text-xs text-zinc-700 leading-relaxed">
                                  {content.counselling.seatAcceptanceFeeNote}
                                </p>
                              </div>

                              {content.counselling.deadlines.length > 0 && (
                                <div className="space-y-1.5 pt-2 border-t border-[#ECEEF1]">
                                  <span className="text-xs font-bold text-[#0F171E] block">
                                    Key Deadlines
                                  </span>
                                  {content.counselling.deadlines.map((dl, dIdx) => (
                                    <div
                                      key={dIdx}
                                      className="flex items-center justify-between gap-2 text-xs"
                                    >
                                      <span className="text-zinc-600">{dl.label}</span>
                                      <span className="font-semibold text-[#0F171E]">
                                        {dl.dateText}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {session.mode === 'before_exam' && (
                      <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                        Preview or download your PDF report now, focus on your IAT 2027 preparation, and return to{' '}
                        <strong>After Exam</strong> mode once scores are out to check round decisions and chance labels.
                      </p>
                    )}
                  </div>

                  {/* 5. PDF Actions ONLY: [Preview PDF] & [Download PDF] */}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={pdfGenerating}
                      onClick={() => void handlePreviewPdf()}
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-white border border-[#0F171E] hover:bg-[#F4F5F7] text-[#0F171E] text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>{pdfGenerating ? 'Preparing...' : 'Preview PDF'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={pdfGenerating}
                      onClick={() => void handleDownloadPdf()}
                      className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <FileText className="w-4 h-4" aria-hidden="true" />
                      <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
                    </button>
                  </div>

                  {/* 6. Helpfulness Feedback ("Did this help you decide?") */}
                  <div className="pt-4 border-t border-[#ECEEF1] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#0F171E]">
                      Did this help you decide?
                    </span>
                    <div className="flex items-center gap-2">
                      {(['yes', 'partly', 'no'] as const).map((opt) => {
                        const label = opt === 'yes' ? 'Yes' : opt === 'partly' ? 'Partly' : 'No';
                        const active = session.helpfulFeedback === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleHelpfulVote(opt)}
                            className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#0F171E] text-white'
                                : 'bg-[#F4F5F7] text-zinc-700 hover:bg-zinc-200'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
