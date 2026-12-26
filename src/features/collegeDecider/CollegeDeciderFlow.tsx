import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
  CURRENT_DECIDER_RULES_VERSION,
  DECIDER_PROGRAMS,
  INDIAN_STATES_AND_UTS,
  TAG_LABELS,
} from './programs';
import {
  buildDisplayRows,
  moveDisplayRow,
} from './displayRows';
import { evaluateCollegeDecider, LOWER_PICK_NOTE } from './scoring';
import { PdfA4Preview } from './PdfA4Preview';
import { generateCounsellingCode } from './reportNarratives';
import { buildDeciderReportModel } from './reportModel';
import {
  buildPriorityLegend,
  getRowSubjectBadges,
} from './subjectBadges';
import {
  formatMinMarksLine,
  formatScheduleLine,
  resolveCounsellingSettings,
} from './settings';
import {
  canAccessCollegeDecider,
  createInitialSessionState,
  DEFAULT_ACCESS_CONFIG,
  deleteMyDeciderSubmission,
  loadDeciderAccessConfig,
  loadLocalDeciderDraft,
  loadMyDeciderSubmission,
  recordDeciderUsage,
  saveLocalDeciderDraft,
  saveMyDeciderSubmission,
  subscribePremiumDeciderContent,
} from './storage';
import type {
  BtechBranchChoice,
  CareerGoalPref,
  CdsPreference,
  DeciderAccessConfig,
  DeciderMode,
  DeciderSessionState,
  EconomicsInterestPref,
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
const TOTAL_MODE_B_STEPS = 18;

function summarizeModeAForCloud(modeA: ModeAAnswers): Record<string, string> {
  const ratings = modeA.subjectInterestRatings;
  const ratingSummary = ratings
    ? (['bio', 'che', 'phy', 'mat', 'cs'] as const)
        .filter((k) => typeof ratings[k] === 'number')
        .map((k) => `${k}:${ratings[k]}`)
        .join(',') || 'none'
    : 'none';
  return {
    maths: modeA.hasClass12Maths || 'yes',
    primary: String(modeA.primarySubject || 'skip'),
    secondary: modeA.secondarySubjects.join(',') || 'none',
    goal: String(modeA.careerGoal || 'exploring'),
    track: String(modeA.degreeTrack || 'all'),
    btechBranch: String(modeA.btechBranch || 'skip'),
    btechStrict: String(modeA.btechBranchStrict || 'skip'),
    conflict: String(modeA.scienceVsBranchChoice || 'none'),
    gStrength: String(modeA.firstPriorityStrength || 3),
    hInstitute: String(modeA.instituteImportance || 3),
    iNearHome: String(modeA.nearHomeImportance || 3),
    economics: String(modeA.economicsInterest || 'skip'),
    cds: String(modeA.cdsPreference || 'skip'),
    explicitPicks: (modeA.explicitPicks ?? []).join(',') || 'none',
    subjectRatings: ratingSummary,
    expectedMarks: modeA.expectedMarksBeforeExam.trim() || 'none',
    coding: String(modeA.codingComfort || 'skip'),
    region: String(modeA.preferredRegion || 'Anywhere'),
    homeState: modeA.homeState || '',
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
  const [modeBStep, setModeBStep] = useState(0); // 0..17
  const [stateFilter, setStateFilter] = useState('');
  const [noMathsAckByStep, setNoMathsAckByStep] = useState<Record<number, boolean>>({});
  const [secondaryNotSureSelected, setSecondaryNotSureSelected] = useState(false);
  const [explicitPicksNoneSelected, setExplicitPicksNoneSelected] = useState(false);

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
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const quizCardRef = useRef<HTMLElement | null>(null);
  const quizBodyRef = useRef<HTMLDivElement | null>(null);
  const savedCloudCodeRef = useRef<string | null>(null);
  const contentRef = useRef<PremiumDeciderContent | null>(null);
  contentRef.current = content;
  const resolvedSettings = useMemo(() => resolveCounsellingSettings(content), [content]);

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

  // Scroll page to top only when switching top-level stages or opening PDF preview
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stage, pdfPreviewOpen]);

  // Keep mobile & desktop anchored cleanly inside the active question container without yanking the page
  useEffect(() => {
    quizBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [modeAStep, modeBStep]);

  // Exit PDF preview on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && pdfPreviewOpen) {
        setPdfPreviewOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pdfPreviewOpen]);

  // Subscribe to live Firestore settings/content (single onSnapshot listener) & load user's cloud submission once
  useEffect(() => {
    if (!isEligible || !uid) {
      setContent(null);
      setHasCloudRecord(false);
      setCloudStatusMsg(null);
      setContentLoading(false);
      return;
    }
    let active = true;
    setContentLoading(true);

    const unsubscribeContent = subscribePremiumDeciderContent(
      (liveContent) => {
        if (!active) return;
        setContent(liveContent);
        contentRef.current = liveContent;
        setContentLoading(false);
      },
      () => {
        if (!active) return;
        setContentLoading(false);
      }
    );

    void loadMyDeciderSubmission(uid)
      .catch(() => null)
      .then((existingSub) => {
        if (!active) return;
        const exists = Boolean(existingSub);
        setHasCloudRecord(exists);
        if (existingSub?.counsellingCode) {
          savedCloudCodeRef.current = existingSub.counsellingCode;
          setSession((prev) => ({
            ...prev,
            counsellingCode: existingSub.counsellingCode,
          }));
        } else {
          savedCloudCodeRef.current = null;
        }
        // Prevent an old browser draft from staying marked for auto-upload after admin deletion
        if (!exists) {
          setSession((prev) =>
            prev.saveToCloudAgreed === true ? { ...prev, saveToCloudAgreed: null } : prev
          );
        }
      });

    return () => {
      active = false;
      unsubscribeContent();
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
        customOrderRulesVersion: session.customOrderRulesVersion,
      }),
    [
      session.mode,
      session.modeA,
      session.modeB,
      content?.tagMatrix,
      session.customOrderIds,
      session.customOrderRulesVersion,
    ]
  );

  const displayRows = useMemo(
    () => buildDisplayRows(evaluation.ordered, session.modeA),
    [evaluation.ordered, session.modeA]
  );

  const reportModel = useMemo(
    () => (pdfPreviewOpen ? buildDeciderReportModel({ session, evaluation, content }) : null),
    [pdfPreviewOpen, session, evaluation, content]
  );

  // --- Offer Helper Message (must stay unconditionally above early returns) ---
  const offerHelperResult = useMemo(() => {
    if (!offeredProgramId) return null;
    const offeredIdx = evaluation.activeOrderIds.indexOf(offeredProgramId);
    if (offeredIdx === -1) return null;
    const offeredItem = evaluation.ordered[offeredIdx];
    const offeredProg = offeredItem?.program ?? DECIDER_PROGRAMS.find((p) => p.id === offeredProgramId);
    if (!offeredProg) return null;
    const ineligibleMaths = offeredItem ? !offeredItem.eligibleMaths : false;
    if (offeredIdx === 0) {
      return {
        tone: 'emerald' as const,
        ineligibleMaths,
        programName: offeredProg.name,
        headingPrefix: 'You got your #1 choice (',
        headingSuffix: ')!',
        detail:
          'You can choose FREEZE after verifying 2027 dates and paying the Seat Acceptance Fee (SAF), because no preference sits higher than #1.',
      };
    }
    const higherCount = offeredIdx;
    return {
      tone: 'blue' as const,
      ineligibleMaths,
      programName: offeredProg.name,
      headingPrefix: `Offered preference #${offeredIdx + 1}: `,
      headingSuffix: '',
      detail: `You have ${higherCount} choice${higherCount > 1 ? 's' : ''} ranked above this in your list. Paying SAF and choosing FLOAT keeps this seat safe while trying for #1–#${offeredIdx} in later rounds.`,
    };
  }, [offeredProgramId, evaluation.activeOrderIds, evaluation.ordered]);

  const persistSubmissionIfAgreed = async (nextSession: DeciderSessionState) => {
    if (!uid || !nextSession.saveToCloudAgreed) return;
    const nextEval = evaluateCollegeDecider({
      mode: nextSession.mode,
      modeA: nextSession.modeA,
      modeB: nextSession.modeB,
      tagMatrix: content?.tagMatrix,
      customOrderIds: nextSession.customOrderIds,
      customOrderRulesVersion: nextSession.customOrderRulesVersion,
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
    const code = nextSession.counsellingCode || generateCounsellingCode(nextSession);
    if (!nextSession.counsellingCode) {
      nextSession = { ...nextSession, counsellingCode: code };
      setSession((prev) => ({ ...prev, counsellingCode: code }));
    }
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
        counsellingCode: code,
      });
      savedCloudCodeRef.current = code;
      setHasCloudRecord(true);
      setCloudStatusMsg('Saved securely to your account.');
      if (user?.email) {
        void recordDeciderUsage({
          uid,
          studentName: nextSession.modeB.studentName || user.displayName || 'Aspirant',
          email: user.email,
          pdfDownloaded: false,
        });
      }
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
    setSecondaryNotSureSelected(false);
    setExplicitPicksNoneSelected(false);
    setSession((prev) => ({ ...prev, mode: pendingMode }));
    if (pendingMode === 'before_exam') {
      setModeAStep(0);
      setStage('mode_a_quiz');
    } else {
      setStage('privacy_gate');
    }
  };

  const handleModeAUpdate = <K extends keyof ModeAAnswers>(key: K, val: ModeAAnswers[K]) => {
    if (key === 'primarySubject') {
      setSecondaryNotSureSelected(false);
    }
    setSession((prev) => {
      const nextModeA: ModeAAnswers = { ...prev.modeA, [key]: val };

      // Clear science-vs-branch conflict answer whenever B, E, or Maths changes
      if (key === 'hasClass12Maths' || key === 'primarySubject' || key === 'btechBranch') {
        nextModeA.scienceVsBranchChoice = '';
      }

      if (key === 'primarySubject') {
        const chosenB = val as ModeAAnswers['primarySubject'];
        nextModeA.secondarySubjects = nextModeA.secondarySubjects.filter(
          (s) => s !== chosenB
        );
        if (chosenB === 'eco' && nextModeA.economicsInterest === 'not_interested') {
          nextModeA.economicsInterest = '';
        }
        if (chosenB === 'eng' && nextModeA.btechBranch === 'not_interested') {
          nextModeA.btechBranch = '';
        }
      }

      if (key === 'btechBranch') {
        const branchVal = val as BtechBranchChoice;
        if (branchVal !== 'dse' && branchVal !== 'eecs' && branchVal !== 'chem') {
          nextModeA.btechBranchStrict = '';
        }
        if (
          branchVal === 'dse' ||
          branchVal === 'eecs' ||
          branchVal === 'chem' ||
          branchVal === 'any'
        ) {
          nextModeA.btechFallback = '';
          if (nextModeA.degreeTrack === 'bs_ms') {
            nextModeA.degreeTrack = 'all';
          }
        }
      }

      if (key === 'degreeTrack' && val === 'all') {
        nextModeA.btechFallback = '';
      }

      if (key === 'degreeTrack' && val === 'bs_ms') {
        nextModeA.btechBranch = 'not_interested';
        nextModeA.btechBranchStrict = '';
        nextModeA.scienceVsBranchChoice = '';
      }

      return {
        ...prev,
        customOrderIds: null, // Clear manual order when an ordering answer changes
        customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
        modeA: nextModeA,
      };
    });
  };

  const handleModeBUpdate = <K extends keyof ModeBAnswers>(key: K, val: ModeBAnswers[K]) => {
    const affectsOrder = key === 'marks' || key === 'ratings';
    setSession((prev) => ({
      ...prev,
      ...(affectsOrder
        ? {
            customOrderIds: null,
            customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
          }
        : {}),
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

  const handleMovePreference = (rowIndex: number, direction: -1 | 1) => {
    const targetIdx = rowIndex + direction;
    if (targetIdx < 0 || targetIdx >= displayRows.length) return;
    const nextOrder = moveDisplayRow(displayRows, rowIndex, direction);

    const nextSession: DeciderSessionState = {
      ...session,
      customOrderIds: nextOrder,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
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
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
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
    const lines = displayRows.map((row) => {
      const suffix = !row.eligibleMaths
        ? ' [Not eligible: needs Class 12 Maths]'
        : row.chanceSummary
          ? ` (${row.chanceSummary})`
          : row.chanceLabel
            ? ` (${row.chanceLabel})`
            : '';
      const portalExtra = row.portalNote && row.eligibleMaths ? ` — ${row.portalNote}` : '';
      return `${row.displayRank}. ${row.displayName}${suffix}${portalExtra}`;
    });
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2200);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handlePreviewPdf = () => {
    setPdfError(null);
    const activeSession = session.counsellingCode
      ? session
      : { ...session, counsellingCode: generateCounsellingCode(session) };
    if (!session.counsellingCode) {
      setSession(activeSession);
    }
    if (
      uid &&
      !savedCloudCodeRef.current &&
      (hasCloudRecord || activeSession.saveToCloudAgreed === true)
    ) {
      void persistSubmissionIfAgreed(
        hasCloudRecord && !activeSession.saveToCloudAgreed
          ? { ...activeSession, saveToCloudAgreed: true }
          : activeSession
      );
    }
    setPdfPreviewOpen(true);
  };

  const handlePrintReport = () => {
    setPdfError(null);
    window.print();
  };

  const handleDownloadPdf = async () => {
    setPdfGenerating(true);
    setPdfError(null);
    const activeSession = session.counsellingCode
      ? session
      : { ...session, counsellingCode: generateCounsellingCode(session) };
    if (!session.counsellingCode) {
      setSession(activeSession);
    }
    if (
      uid &&
      !savedCloudCodeRef.current &&
      (hasCloudRecord || activeSession.saveToCloudAgreed === true)
    ) {
      void persistSubmissionIfAgreed(
        hasCloudRecord && !activeSession.saveToCloudAgreed
          ? { ...activeSession, saveToCloudAgreed: true }
          : activeSession
      );
    }
    try {
      void trackEvent('college_decider_report_downloaded', { format: 'pdf', mode: activeSession.mode });
      const { downloadDeciderPdf } = await import('./reportGenerator');
      await downloadDeciderPdf({ session: activeSession, evaluation, content: contentRef.current });
      if (uid && user?.email) {
        void recordDeciderUsage({
          uid,
          studentName: activeSession.modeB.studentName || user.displayName || 'Aspirant',
          email: user.email,
          pdfDownloaded: true,
        });
      }
    } catch {
      setPdfError(
        'Could not generate the PDF file automatically in this browser. Open "Preview PDF" and use "Print / Save PDF" to save it directly.'
      );
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleHelpfulVote = (choice: 'yes' | 'partly' | 'no') => {
    setSession((prev) => ({ ...prev, helpfulFeedback: choice }));
    void trackEvent('college_decider_helpful', { response: choice, mode: session.mode });
  };

  const isQuizStage =
    !pdfPreviewOpen &&
    (stage === 'confirm_session' ||
      stage === 'mode_a_quiz' ||
      stage === 'privacy_gate' ||
      stage === 'mode_b_quiz');

  const topNavBar = (
    <div className="decider-no-print flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
        <button
          type="button"
          onClick={() => onNavigatePage('home')}
          className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap ${
            isQuizStage ? 'px-2.5 sm:px-3.5 py-1.5 sm:py-2' : 'px-3 sm:px-3.5 py-1.5 sm:py-2'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className={isQuizStage ? 'hidden sm:inline' : ''}>Back to </span>Home
          </span>
        </button>
        <button
          type="button"
          onClick={() => onNavigatePage('rank-predictor')}
          className={`inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] transition-colors cursor-pointer whitespace-nowrap ${
            isQuizStage ? 'px-2.5 sm:px-3.5 py-1.5 sm:py-2' : 'px-3 sm:px-3.5 py-1.5 sm:py-2'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            <span className={isQuizStage ? 'hidden sm:inline' : ''}>Back to </span>Rank Predictor
          </span>
        </button>
      </div>

      {isEligible && (
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {pdfPreviewOpen ? (
            <button
              type="button"
              onClick={() => setPdfPreviewOpen(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 sm:py-2 rounded-full bg-[#0F171E] hover:bg-zinc-800 text-[11px] sm:text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Results</span>
            </button>
          ) : isQuizStage ? (
            <button
              type="button"
              onClick={() => setStage('mode_picker')}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11px] sm:text-xs font-semibold text-[#0F171E] cursor-pointer whitespace-nowrap"
            >
              <span className="sm:hidden">Mode</span>
              <span className="hidden sm:inline">Change Mode</span>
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

  // --- Unified 18-Question Quiz Renderer (adapted for Before Exam vs After Exam) ---
  const renderQuizQuestion = (quizMode: DeciderMode) => {
    const isAfterExam = quizMode === 'after_exam';
    const totalSteps = isAfterExam ? TOTAL_MODE_B_STEPS : TOTAL_MODE_A_STEPS;
    const q = isAfterExam ? modeBStep : modeAStep;
    const setStep = isAfterExam ? setModeBStep : setModeAStep;
    const finishQuiz = isAfterExam ? handleFinishModeB : handleFinishModeA;

    const progressPct = Math.round(((q + 1) / totalSteps) * 100);
    const isLast = q === totalSteps - 1;

    const isStepAnswered = (() => {
      const mA = session.modeA;
      const mB = session.modeB;
      switch (q) {
        case 0:
          return mA.hasClass12Maths === 'yes' || mA.hasClass12Maths === 'no';
        case 1:
          return Boolean(mA.primarySubject) && mA.primarySubject !== 'skip';
        case 2:
          return mA.secondarySubjects.length > 0 || secondaryNotSureSelected;
        case 3:
          return Boolean(mA.careerGoal) && mA.careerGoal !== 'skip';
        case 4:
          return Boolean(mA.degreeTrack) && mA.degreeTrack !== 'skip';
        case 5: {
          const hasBranch = Boolean(mA.btechBranch) && mA.btechBranch !== 'skip';
          const needsStrict = ['dse', 'eecs', 'chem'].includes(mA.btechBranch);
          const hasStrict =
            !needsStrict ||
            (Boolean(mA.btechBranchStrict) && mA.btechBranchStrict !== 'skip');
          return hasBranch && hasStrict;
        }
        case 6:
          return Boolean(mA.economicsInterest) && mA.economicsInterest !== 'skip';
        case 7:
          return Boolean(mA.cdsPreference) && mA.cdsPreference !== 'skip';
        case 8:
          return typeof mA.firstPriorityStrength === 'number';
        case 9:
          return typeof mA.instituteImportance === 'number';
        case 10:
          return mA.homeState.trim().length > 0;
        case 11:
          return typeof mA.nearHomeImportance === 'number';
        case 12:
          return (mA.explicitPicks?.length ?? 0) > 0 || explicitPicksNoneSelected;
        case 13: {
          const hasName = mB.studentName.trim().length > 0;
          if (isAfterExam) {
            const marksTrimmed = mB.marks.trim();
            const marksNum = Number(marksTrimmed);
            const hasMarks =
              marksTrimmed !== '' &&
              Number.isFinite(marksNum) &&
              marksNum >= 0 &&
              marksNum <= 240;
            return hasName && hasMarks && Boolean(mB.category);
          }
          const expTrimmed = mA.expectedMarksBeforeExam.trim();
          const expValid =
            expTrimmed === '' ||
            (Number.isFinite(Number(expTrimmed)) &&
              Number(expTrimmed) >= 0 &&
              Number(expTrimmed) <= 240);
          return hasName && expValid;
        }
        case 14:
          return Boolean(mA.codingComfort) && mA.codingComfort !== 'skip';
        case 15:
          return Boolean(mA.campusSetting) && mA.campusSetting !== 'skip';
        case 16:
          return Boolean(mA.preferredRegion) && mA.preferredRegion !== 'skip';
        case 17:
        default:
          return (
            typeof mA.nirfImportance === 'number' &&
            Boolean(mA.campusAgePref) &&
            mA.campusAgePref !== 'skip'
          );
      }
    })();

    const goNext = () => {
      if (!isStepAnswered) return;
      if (isLast) {
        void finishQuiz();
      } else {
        setStep((s) => Math.min(totalSteps - 1, s + 1));
      }
    };

    const chipClass = (active: boolean) =>
      `px-3 sm:px-4 py-2 sm:py-2.5 min-h-[38px] sm:min-h-[42px] rounded-xl text-[13px] sm:text-[15px] font-semibold leading-snug transition-colors cursor-pointer text-left ${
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

    const liveMarksNum =
      session.modeB.marks.trim() !== '' && Number.isFinite(Number(session.modeB.marks))
        ? Math.max(0, Math.min(240, Number(session.modeB.marks)))
        : null;
    const liveRank =
      liveMarksNum !== null ? calculateApproximateOverallRank(liveMarksNum) : null;

    const conflictScienceLabel =
      TAG_LABELS.find((t) => t.key === session.modeA.primarySubject)?.label ?? '';
    const conflictBranchLabel =
      session.modeA.btechBranch === 'dse'
        ? 'Data Science'
        : session.modeA.btechBranch === 'eecs'
          ? 'Electrical and Computer Science'
          : session.modeA.btechBranch === 'chem'
            ? 'Chemical Engineering'
            : '';
    const needsConflictQuestion =
      session.modeA.hasClass12Maths === 'yes' &&
      ['bio', 'che', 'phy', 'env'].includes(session.modeA.primarySubject) &&
      ['dse', 'eecs', 'chem'].includes(session.modeA.btechBranch);

    const renderConflictPrompt = () =>
      needsConflictQuestion ? (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 space-y-2 mt-2">
          <p className="text-xs sm:text-sm font-bold text-[#0F171E]">
            Which matters more to you: {conflictScienceLabel} or B.Tech {conflictBranchLabel}?
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleModeAUpdate('scienceVsBranchChoice', 'subject')}
              className={chipClass(session.modeA.scienceVsBranchChoice === 'subject')}
            >
              {conflictScienceLabel}
            </button>
            <button
              type="button"
              onClick={() => handleModeAUpdate('scienceVsBranchChoice', 'branch')}
              className={chipClass(session.modeA.scienceVsBranchChoice === 'branch')}
            >
              B.Tech {conflictBranchLabel}
            </button>
          </div>
          <p className="text-[11px] text-zinc-600">
            If unanswered, {conflictScienceLabel} (Science/Default track) is used.
          </p>
        </div>
      ) : null;

    const hasNoMathsTriggerForStep = (stepIdx: number): boolean => {
      if (session.modeA.hasClass12Maths !== 'no') return false;
      if (stepIdx === 1) {
        return ['cs', 'eng', 'eco'].includes(session.modeA.primarySubject);
      }
      if (stepIdx === 2) {
        return session.modeA.secondarySubjects.some(
          (s) => s === 'cs' || s === 'eng' || s === 'eco'
        );
      }
      if (stepIdx === 3) {
        return ['tech_data', 'engineering', 'finance_policy'].includes(
          session.modeA.careerGoal
        );
      }
      if (stepIdx === 5) {
        return ['dse', 'eecs', 'chem', 'any'].includes(session.modeA.btechBranch);
      }
      if (stepIdx === 6) {
        return [
          'want',
          'open',
          'first_priority',
          'interested_with_subjects',
          'backup_only',
        ].includes(session.modeA.economicsInterest);
      }
      return false;
    };

    const handleChangeAnswerFromNoMathsWarn = (stepIdx: number) => {
      if (stepIdx === 1) {
        handleModeAUpdate('primarySubject', '');
      } else if (stepIdx === 2) {
        handleModeAUpdate(
          'secondarySubjects',
          session.modeA.secondarySubjects.filter(
            (s) => s !== 'cs' && s !== 'eng' && s !== 'eco'
          )
        );
      } else if (stepIdx === 3) {
        handleModeAUpdate('careerGoal', '');
      } else if (stepIdx === 5) {
        handleModeAUpdate('btechBranch', '');
      } else if (stepIdx === 6) {
        handleModeAUpdate('economicsInterest', '');
      }
      setNoMathsAckByStep((prev) => ({ ...prev, [stepIdx]: false }));
    };

    const renderNoMathsWarning = (stepIdx: number) => {
      if (!hasNoMathsTriggerForStep(stepIdx) || noMathsAckByStep[stepIdx]) {
        return null;
      }
      return (
        <div className="rounded-xl bg-red-50 border border-red-200 p-3 space-y-2 mt-2">
          <p className="text-xs sm:text-sm font-semibold text-red-800">
            This needs Class 12 Maths, so you are not eligible for those programmes.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleChangeAnswerFromNoMathsWarn(stepIdx)}
              className="px-3.5 py-1.5 rounded-full bg-white border border-red-300 hover:bg-red-100 text-xs font-semibold text-red-800 cursor-pointer"
            >
              Change my answer
            </button>
            <button
              type="button"
              onClick={() => {
                setNoMathsAckByStep((prev) => ({ ...prev, [stepIdx]: true }));
                goNext();
              }}
              className="px-3.5 py-1.5 rounded-full bg-[#0F171E] hover:bg-zinc-800 text-xs font-semibold text-white cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      );
    };

    const ratingOptions = [1, 2, 3, 4, 5] as const;

    let questionTitle = '';
    let body: ReactNode = null;

    switch (q) {
      case 0:
        questionTitle = 'A. Did you have Mathematics in Class 12?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setNoMathsAckByStep({});
                  handleModeAUpdate('hasClass12Maths', 'yes');
                }}
                className={chipClass(session.modeA.hasClass12Maths === 'yes')}
              >
                Yes, I have Maths
              </button>
              <button
                type="button"
                onClick={() => {
                  setNoMathsAckByStep({});
                  handleModeAUpdate('hasClass12Maths', 'no');
                }}
                className={chipClass(session.modeA.hasClass12Maths === 'no')}
              >
                No Maths
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              6 of the 13 IISER options require Class 12 Mathematics (CDS, Bhopal B.Tech &amp; BS Economics tracks).
            </p>
          </div>
        );
        break;

      case 1:
        questionTitle = 'B. What is your first subject priority?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {TAG_LABELS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setNoMathsAckByStep((prev) => ({ ...prev, 1: false }));
                    handleModeAUpdate('primarySubject', t.key);
                  }}
                  className={chipClass(session.modeA.primarySubject === t.key)}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setNoMathsAckByStep((prev) => ({ ...prev, 1: false }));
                  handleModeAUpdate('primarySubject', 'none');
                }}
                className={chipClass(session.modeA.primarySubject === 'none')}
              >
                Not sure
              </button>
            </div>
            {renderConflictPrompt()}
            {renderNoMathsWarning(1)}
          </div>
        );
        break;

      case 2:
        questionTitle =
          'C. Second subject priority (excluding first) & optional 1–5 ratings';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {TAG_LABELS.filter((t) => t.key !== session.modeA.primarySubject).map((t) => {
                const selected = session.modeA.secondarySubjects.includes(t.key);
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setNoMathsAckByStep((prev) => ({ ...prev, 2: false }));
                      setSecondaryNotSureSelected(false);
                      if (selected) {
                        handleModeAUpdate('secondarySubjects', []);
                      } else {
                        handleModeAUpdate('secondarySubjects', [t.key]);
                      }
                    }}
                    className={chipClass(selected)}
                  >
                    {t.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setNoMathsAckByStep((prev) => ({ ...prev, 2: false }));
                  setSecondaryNotSureSelected(true);
                  handleModeAUpdate('secondarySubjects', []);
                }}
                className={chipClass(
                  secondaryNotSureSelected && session.modeA.secondarySubjects.length === 0
                )}
              >
                Not sure
              </button>
            </div>

            {renderNoMathsWarning(2)}

            <div className="space-y-2 pt-1.5">
              <div>
                <p className="text-xs font-bold text-[#0F171E]">
                  Subject interest ratings (1–5, optional)
                </p>
                <p className="text-[11px] text-zinc-500">
                  Used in your explanations and advice without overriding your suggested list. Leave blank if you prefer not to rate.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {(
                  [
                    { key: 'bio', label: 'Biology' },
                    { key: 'che', label: 'Chemistry' },
                    { key: 'phy', label: 'Physics' },
                    { key: 'mat', label: 'Mathematics' },
                    { key: 'cs', label: 'Data Science / CS' },
                  ] as const
                ).map(({ key, label }) => {
                  const explicitVal = session.modeA.subjectInterestRatings?.[key];
                  return (
                    <div
                      key={key}
                      className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-xs font-semibold text-[#0F171E] min-w-0 truncate">
                        {label}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {ratingOptions.map((num) => (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={explicitVal === num}
                            onClick={() => {
                              const nextExplicit = { ...(session.modeA.subjectInterestRatings ?? {}) };
                              if (explicitVal === num) {
                                delete nextExplicit[key];
                              } else {
                                nextExplicit[key] = num;
                              }
                              handleModeAUpdate('subjectInterestRatings', nextExplicit);
                              if (explicitVal !== num) {
                                handleModeBUpdate('ratings', {
                                  ...session.modeB.ratings,
                                  [key]: num,
                                } as Record<TagKey, number>);
                              }
                            }}
                            className={`w-6 h-7 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                              explicitVal === num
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
            </div>
          </div>
        );
        break;

      case 3:
        questionTitle = 'D. What is your main career goal?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'research_phd', label: 'Research' },
                  { id: 'tech_data', label: 'Data Science / AI' },
                  { id: 'engineering', label: 'Engineering' },
                  { id: 'finance_policy', label: 'Economics / Finance' },
                  { id: 'exploring', label: 'Mixed or not sure' },
                ] as { id: CareerGoalPref; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setNoMathsAckByStep((prev) => ({ ...prev, 3: false }));
                    handleModeAUpdate('careerGoal', opt.id);
                  }}
                  className={chipClass(session.modeA.careerGoal === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {renderNoMathsWarning(3)}
          </div>
        );
        break;

      case 4:
        questionTitle = 'Degree focus: Do you want 5-year BS-MS only, or stay open to B.Tech / BS Econ?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'bs_ms', label: '5-yr BS-MS only (move B.Tech to end)' },
                  { id: 'all', label: 'Open to BS-MS, B.Tech & BS Econ' },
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
            <p className="text-xs text-zinc-500">
              Choosing BS-MS only moves the three IISER Bhopal B.Tech programmes to the bottom.
            </p>
          </div>
        );
        break;

      case 5: {
        questionTitle = 'E. Which IISER Bhopal B.Tech branch interests you?';
        const showNotInterestedBtech = session.modeA.primarySubject !== 'eng';
        const eOptions: { id: BtechBranchChoice; label: string }[] = [
          { id: 'dse', label: 'Data Science (DSE)' },
          { id: 'eecs', label: 'Electrical & Computer Science (EECS)' },
          { id: 'chem', label: 'Chemical Engineering' },
          { id: 'any', label: 'Open to any branch' },
          ...(showNotInterestedBtech
            ? ([{ id: 'not_interested', label: 'Not interested in B.Tech' }] as const)
            : []),
        ];
        const showF = ['dse', 'eecs', 'chem'].includes(session.modeA.btechBranch);
        body = (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {eOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setNoMathsAckByStep((prev) => ({ ...prev, 5: false }));
                    handleModeAUpdate('btechBranch', opt.id);
                  }}
                  className={chipClass(session.modeA.btechBranch === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {showF && (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 space-y-2">
                <span className="block text-xs sm:text-sm font-bold text-[#0F171E]">
                  F. Since you chose a specific branch: <span className="text-red-600">*</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleModeAUpdate('btechBranchStrict', 'only_this')}
                    className={chipClass(session.modeA.btechBranchStrict === 'only_this')}
                  >
                    Only this branch
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeAUpdate('btechBranchStrict', 'other_fine')}
                    className={chipClass(session.modeA.btechBranchStrict === 'other_fine')}
                  >
                    Other branches are fine
                  </button>
                </div>
              </div>
            )}

            {renderConflictPrompt()}
            {renderNoMathsWarning(5)}
          </div>
        );
        break;
      }

      case 6: {
        questionTitle = 'J. How keen are you on Economics (Bhopal BS Econ / Tirupati BS Econ & Stat)?';
        const hideNoEcon = session.modeA.primarySubject === 'eco';
        const jOptions: { id: EconomicsInterestPref; label: string }[] = [
          { id: 'want', label: 'Want it' },
          { id: 'open', label: 'Open to it' },
          ...(hideNoEcon
            ? []
            : ([{ id: 'not_interested', label: 'Not interested' }] as const)),
        ];
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {jOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setNoMathsAckByStep((prev) => ({ ...prev, 6: false }));
                    handleModeAUpdate('economicsInterest', opt.id);
                  }}
                  className={chipClass(session.modeA.economicsInterest === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {renderNoMathsWarning(6)}
          </div>
        );
        break;
      }

      case 7:
        questionTitle = 'K. Data Science course preference (IISER Kolkata CDS)';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'open_cds', label: 'Open to Kolkata CDS' },
                  { id: 'only_pure_bsms', label: 'Only pure BS-MS' },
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
            <p className="text-xs text-zinc-500">
              Selecting &ldquo;Only pure BS-MS&rdquo; moves Kolkata BS-MS Computational and Data Sciences to the end.
            </p>
          </div>
        );
        break;

      case 8:
        questionTitle = 'G. How much do you want your first subject or branch? (1–5)';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-5 gap-2 max-w-md">
              {ratingOptions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleModeAUpdate('firstPriorityStrength', v)}
                  className={chipClass(session.modeA.firstPriorityStrength === v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              1 = low, 5 = absolute must (G = 5 blocks institute lock on DS/Engineering).
            </p>
          </div>
        );
        break;

      case 9:
        questionTitle = 'H. How much does institute reputation matter to you? (1–5)';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-5 gap-2 max-w-md">
              {ratingOptions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleModeAUpdate('instituteImportance', v)}
                  className={chipClass(session.modeA.instituteImportance === v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              On Data Science and Engineering tracks, H &gt; G (unless G = 5) locks Pune, Kolkata, Mohali &amp; Bhopal BS-MS on top.
            </p>
          </div>
        );
        break;

      case 10:
        questionTitle = 'Home State / UT (for near-home FREEZE advisory)';
        body = (
          <div className="space-y-2.5">
            <input
              type="text"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              placeholder="Search your state or UT..."
              className="w-full sm:max-w-sm min-h-[42px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-sm sm:text-base font-medium text-[#0F171E] focus:outline-none focus:border-[#0F171E]"
            />
            <div className="flex flex-wrap gap-1.5 max-h-[140px] sm:max-h-[205px] overflow-y-auto overscroll-contain pr-1">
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
              Near-home preference never changes the preference order. Living in a state gives no admission advantage.
            </p>
          </div>
        );
        break;

      case 11:
        questionTitle = 'I. How much does studying near home matter to you? (1–5)';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-5 gap-2 max-w-md">
              {ratingOptions.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => handleModeAUpdate('nearHomeImportance', v)}
                  className={chipClass(session.modeA.nearHomeImportance === v)}
                >
                  {v}
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">
              Never changes your 1–13 order. If 4 or 5 and your state has an IISER, a red FREEZE reminder is added below your list.
            </p>
          </div>
        );
        break;

      case 12: {
        questionTitle = 'L. Any college you definitely want first? (Pick up to 2, or No specific preference)';
        const pickedIds = session.modeA.explicitPicks ?? [];
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[240px] overflow-y-auto overscroll-contain pr-1">
              <button
                type="button"
                onClick={() => {
                  setExplicitPicksNoneSelected(true);
                  handleModeAUpdate('explicitPicks', []);
                }}
                className={`${chipClass(explicitPicksNoneSelected && pickedIds.length === 0)} sm:col-span-2`}
              >
                No specific preference (let my quiz answers decide)
              </button>
              {DECIDER_PROGRAMS.map((prog) => {
                const pickIdx = pickedIds.indexOf(prog.id);
                const selected = pickIdx !== -1;
                const isRedIneligible = session.modeA.hasClass12Maths === 'no' && prog.mathsRequired;
                return (
                  <button
                    key={prog.id}
                    type="button"
                    onClick={() => {
                      setExplicitPicksNoneSelected(false);
                      if (selected) {
                        handleModeAUpdate(
                          'explicitPicks',
                          pickedIds.filter((id) => id !== prog.id)
                        );
                      } else if (pickedIds.length < 2) {
                        handleModeAUpdate('explicitPicks', [...pickedIds, prog.id]);
                      }
                    }}
                    className={`${chipClass(selected)} flex items-center justify-between gap-2`}
                  >
                    <span className={`truncate ${isRedIneligible && !selected ? 'text-red-600' : ''}`}>
                      {prog.name}
                      {isRedIneligible ? ' (Not eligible: needs Class 12 Maths)' : ''}
                    </span>
                    {selected && (
                      <span className="px-2 py-0.5 rounded-full bg-white text-[#0F171E] text-[11px] font-bold shrink-0">
                        #{pickIdx + 1}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-zinc-500">
              {LOWER_PICK_NOTE} Maths eligibility still keeps Maths-required options at the bottom when Maths is No.
            </p>
          </div>
        );
        break;
      }

      case 13:
        questionTitle = isAfterExam
          ? 'Your Name, Category & Exact Exam Marks / Rank (After Exam)'
          : 'Your Name & Expected Marks out of 240 (Before Exam)';
        body = isAfterExam ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Student Name (printed big on PDF) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={session.modeB.studentName}
                  onChange={(e) => handleModeBUpdate('studentName', e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 text-sm font-semibold text-[#0F171E]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Exact Marks Scored (0–240) <span className="text-red-600">*</span>
                </label>
                <input
                  type="number"
                  min={0}
                  max={240}
                  step={0.5}
                  value={session.modeB.marks}
                  onChange={(e) => handleModeBUpdate('marks', e.target.value)}
                  placeholder="e.g. 142"
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 text-sm sm:text-base font-bold text-[#0F171E] tabular-nums"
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
                  className="w-full min-h-[40px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 text-sm font-semibold text-[#0F171E] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-2.5 items-end">
              <div className="space-y-1">
                <span className="block text-xs font-semibold text-zinc-700">
                  Category <span className="text-red-600">*</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['General', 'OBC-NCL', 'SC', 'ST', 'EWS', 'PwD', 'KM'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleModeBUpdate('category', cat)}
                      className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold cursor-pointer ${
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
                  className="w-full min-h-[36px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 text-sm font-semibold text-[#0F171E] tabular-nums"
                />
              </div>
            </div>

            {liveRank && (
              <div className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 py-2 text-xs text-[#0F171E]">
                Website CRL estimate from {liveMarksNum}/240:{' '}
                <strong className="font-bold">{liveRank.estimateText}</strong>
                <span className="text-[11px] text-zinc-500 ml-1.5">
                  (Downloadable PDF prints your exact marks scored only, not expected rank.)
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Student Name (printed big on PDF report) <span className="text-red-600">*</span>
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

      case 14:
        questionTitle = 'How do you feel about coding & programming?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'love', label: 'Love heavy coding' },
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
            <p className="text-xs text-zinc-500">
              On the Science/Default track, loving heavy coding boosts Kolkata CDS, Bhopal DSE, and EECS right after IISER TVM.
            </p>
          </div>
        );
        break;

      case 15:
        questionTitle = 'Campus vibe preference (context only; never changes order)';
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

      case 16:
        questionTitle = 'Preferred region & climate (context only; never changes order)';
        body = (
          <div className="space-y-3">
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

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-600">Climate comfort (optional)</span>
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
            </div>
          </div>
        );
        break;

      case 17:
      default:
        questionTitle = 'NIRF / campus maturity context & optional notes';
        body = (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-600">
                How much do NIRF rankings matter? (context reminder only; never changes order) <span className="text-red-600">*</span>
              </span>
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
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-zinc-600">
                Campus maturity preference (context only) <span className="text-red-600">*</span>
              </span>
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
            </div>

            {isAfterExam && (
              <div className="space-y-1 pt-1">
                <label className="block text-xs font-semibold text-zinc-700">
                  Optional note or doubt for your PDF report ({session.modeB.notes.length}/600)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={session.modeB.notes}
                  onChange={(e) => handleModeBUpdate('notes', e.target.value)}
                  placeholder="e.g. Any doubt about hostel, fees, placements, or counselling rounds..."
                  className="w-full rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 py-2 text-xs sm:text-sm text-[#0F171E] focus:outline-none focus:border-[#0F171E]"
                />
              </div>
            )}
          </div>
        );
        break;
    }

    return (
      <div className="flex flex-col flex-1 min-h-0 gap-2.5 sm:gap-4">
        <div className="shrink-0 space-y-2 sm:space-y-2.5">
          <div className="space-y-1 sm:space-y-1.5">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold text-zinc-500">
              <div className="flex flex-wrap items-center gap-2">
                <span>
                  {isAfterExam ? 'Mode B · After-Exam' : 'Mode A · Before-Exam'} · Question {q + 1} of{' '}
                  {totalSteps}
                </span>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[10px] font-bold text-red-700">
                  <span aria-hidden="true">*</span>
                  <span>Required</span>
                </span>
              </div>
              <span className="tabular-nums">{progressPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#ECEEF1] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F171E] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <h2 className="font-display text-[17px] sm:text-[22px] font-bold text-[#0F171E] leading-snug">
            {questionTitle} <span className="text-red-600" aria-hidden="true">*</span>
          </h2>
        </div>

        <div ref={quizBodyRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 sm:pr-1">
          {body}
        </div>

        <div className="shrink-0 pt-2.5 sm:pt-3 border-t border-[#ECEEF1] flex flex-col gap-2">
          {!isStepAnswered && (
            <p className="text-[11px] sm:text-xs font-medium text-red-700">
              This question is required — please select or fill an answer above to proceed.
            </p>
          )}

          <div className="flex items-center justify-between gap-2 w-full">
            <button
              type="button"
              onClick={() => {
                if (q === 0) setStage('mode_picker');
                else setStep((s) => Math.max(0, s - 1));
              }}
              className="flex-1 sm:flex-none px-4 sm:px-5 py-2 sm:py-2.5 min-h-[42px] sm:min-h-[44px] rounded-full bg-white border border-[#DFE3E8] hover:border-zinc-400 text-sm font-semibold text-zinc-700 cursor-pointer text-center"
            >
              Back
            </button>

            <button
              type="button"
              disabled={!isStepAnswered}
              onClick={goNext}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2 sm:py-2.5 min-h-[42px] sm:min-h-[44px] rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              <span>
                {isLast ? (isAfterExam ? 'See Counselling Plan' : 'See Predicted Order') : 'Next'}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`relative bg-[#F4F5F7] text-[#0F171E] overflow-x-clip ${
        isQuizStage ? 'min-h-[calc(100dvh-64px)] pb-3 sm:pb-6' : 'min-h-screen pb-16 sm:pb-24'
      } print:min-h-0 print:bg-white print:pb-0`}
    >
      <div
        aria-hidden="true"
        className="decider-no-print pointer-events-none fixed inset-x-0 top-0 h-[360px] -z-0 bg-[radial-gradient(ellipse_60%_55%_at_18%_0%,rgba(219,234,254,0.65),transparent_70%),radial-gradient(ellipse_55%_50%_at_85%_8%,rgba(224,231,255,0.5),transparent_72%)]"
      />
      <div
        className={`relative z-10 w-full max-w-[920px] mx-auto px-2.5 sm:px-6 lg:px-8 ${
          isQuizStage ? 'pt-2 sm:pt-3.5 space-y-2 sm:space-y-3' : 'pt-5 sm:pt-10 space-y-5 sm:space-y-6'
        } print:max-w-none print:px-0 print:pt-0 print:space-y-0`}
      >
        {/* Top-left Home & Rank Predictor navigation buttons */}
        {topNavBar}

        {/* Standalone Header (hidden once the quiz starts so desktop & mobile fit on one screen) */}
        {!isQuizStage && (
          <header className="decider-no-print space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#0F171E] text-white text-xs font-bold">
                IATX Edge
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                Subscriber Access Active
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.03em] text-[#0F171E] leading-tight">
              {pdfPreviewOpen ? 'PDF Report Preview' : 'College Decider & Counselling'}
            </h1>
            <p className="text-sm sm:text-[15px] text-zinc-600 max-w-2xl leading-relaxed">
              Predict your 1–13 IISER preference order purely from your academic interests and exam marks, with official guidance and a downloadable PDF report.
            </p>
          </header>
        )}

        {/* Main Standalone Card (contained cleanly in 1 mobile & desktop viewport during quiz, flows on results) */}
        <section
          ref={quizCardRef}
          className={`bg-white border border-[#E5E7EB] shadow-[0_16px_40px_-24px_rgba(15,23,42,0.14)] ${
            isQuizStage
              ? 'rounded-[20px] sm:rounded-[26px] p-3.5 sm:p-5 lg:p-6 max-h-[calc(100dvh-114px)] sm:max-h-[calc(100dvh-136px)] flex flex-col overflow-hidden'
              : 'rounded-[24px] sm:rounded-[28px] p-4 sm:p-8 space-y-5 sm:space-y-6'
          } print:border-0 print:shadow-none print:rounded-none print:p-0 print:bg-white`}
        >
          {/* PDF PREVIEW FULL-PAGE A4 DOCUMENT STATE */}
          {pdfPreviewOpen && reportModel ? (
            <PdfA4Preview
              model={reportModel}
              pdfGenerating={pdfGenerating}
              pdfError={pdfError}
              onBackToResults={() => setPdfPreviewOpen(false)}
              onPrint={handlePrintReport}
              onDownloadPdf={() => void handleDownloadPdf()}
            />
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
                    <p className="text-xs text-zinc-500">
                      When you save answers or download your PDF, the admin can see your name, login email, and that you used College Decider (including PDF download status). Your PDF file itself is not stored.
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
                        18 quick subject, Economics, CDS &amp; B.Tech preference questions plus optional expected marks out of 240.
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
                        Same 18 questions adapted for counselling — add exact exam marks, category, chance labels &amp; PDF report.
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
                      ? 'We will go through 18 quick after-exam counselling questions to build your IISER preference order, chance labels, and PDF report.'
                      : 'We will go through 18 quick interest questions to predict your personal IISER preference order.'}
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
              {stage === 'mode_a_quiz' && renderQuizQuestion('before_exam')}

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
                    We do save your answers to prepare your guidance. Only you and the admin can see them. When you save answers or download your PDF, the admin can also see your name, login email, and that you used College Decider (your PDF itself is not stored). If you are under 18, ask a parent before continuing.
                  </p>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSecondaryNotSureSelected(false);
                        setExplicitPicksNoneSelected(false);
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
                        setSecondaryNotSureSelected(false);
                        setExplicitPicksNoneSelected(false);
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
              {stage === 'mode_b_quiz' && renderQuizQuestion('after_exam')}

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
                      {evaluation.notices.map((line, i) => {
                        const displayLine = /minimum of \d+%.*General \/ OBC-NCL \/ EWS/i.test(line)
                          ? formatMinMarksLine(resolvedSettings)
                          : line;
                        return (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2
                              className="w-4 h-4 text-[#0F171E] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{displayLine}</span>
                          </li>
                        );
                      })}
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

                  {/* 3. Predicted Preference Order + Expandable College Cards */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display text-xl font-bold text-[#0F171E]">
                          Predicted Preference Order (1–{displayRows.length})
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
                        Mentor card notes have not been published yet. Your rule-based preference ranking still works below.
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {displayRows.map((row, idx) => {
                        const primaryProgId = row.programIds[0];
                        const isExpanded = Boolean(expandedCardIds[primaryProgId]);

                        const badgeLabel = row.chanceSummary ?? row.chanceLabel;
                        const chanceBadgeClass =
                          row.chanceLabel === 'Likely'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : row.chanceLabel === 'Borderline'
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : row.chanceLabel === 'Less likely, but possible'
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : 'bg-slate-100 border-slate-300 text-slate-700';

                        return (
                          <div
                            key={row.key}
                            className={`rounded-2xl border overflow-hidden transition-colors ${
                              !row.eligibleMaths
                                ? 'bg-red-50/40 border-red-200'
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
                                    [primaryProgId]: !prev[primaryProgId],
                                  }))
                                }
                                className="flex-1 min-w-[200px] text-left flex items-center gap-3 cursor-pointer"
                              >
                                <span className="w-8 h-8 rounded-full bg-[#0F171E] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                                  {row.displayRank}
                                </span>
                                <div className="min-w-0">
                                  <span className="inline-flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`font-display text-sm sm:text-base font-bold ${
                                        !row.eligibleMaths ? 'text-red-600' : 'text-[#0F171E]'
                                      }`}
                                    >
                                      {row.displayName}
                                    </span>
                                    {getRowSubjectBadges(
                                      row.programIds,
                                      row.eligibleMaths,
                                      session.modeA,
                                      content
                                    ).map((badge) => (
                                      <span
                                        key={badge.key}
                                        title={`${badge.label} (${badge.tone === 'primary' ? '1st' : '2nd'} priority)`}
                                        aria-label={`${badge.label} (${badge.tone === 'primary' ? '1st' : '2nd'} priority)`}
                                        className={`inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-white font-bold text-[10px] uppercase tracking-wide shrink-0 leading-none ${
                                          badge.tone === 'primary' ? 'bg-[#0F172A]' : 'bg-[#CA8A04]'
                                        }`}
                                      >
                                        {badge.code}
                                      </span>
                                    ))}
                                  </span>
                                  <span className="text-xs text-zinc-500 block">
                                    {row.state} · {row.region} India
                                    {row.eligibleMaths
                                      ? row.ruleMoved
                                        ? ' · Moved by rule'
                                        : ' · Track order'
                                      : ' · Not eligible: needs Class 12 Maths'}
                                  </span>
                                  {row.portalNote && row.eligibleMaths && (
                                    <span className="text-[11px] italic text-zinc-600 block mt-0.5">
                                      {row.portalNote}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <div className="flex items-center gap-2 shrink-0">
                                {!row.eligibleMaths ? (
                                  <span className="px-2.5 py-1 rounded-full bg-red-100 border border-red-300 text-[11px] font-bold text-red-700">
                                    Not eligible: needs Class 12 Maths
                                  </span>
                                ) : (
                                  badgeLabel && (
                                    <span
                                      className={`px-2.5 py-1 rounded-full border text-[11px] font-bold ${chanceBadgeClass}`}
                                    >
                                      {badgeLabel}
                                    </span>
                                  )
                                )}

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMovePreference(idx, -1)}
                                    aria-label={`Move ${row.displayName} up`}
                                    className="w-8 h-8 rounded-lg bg-[#F4F5F7] hover:bg-zinc-200 disabled:opacity-35 flex items-center justify-center text-[#0F171E] cursor-pointer"
                                  >
                                    <ArrowUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === displayRows.length - 1}
                                    onClick={() => handleMovePreference(idx, 1)}
                                    aria-label={`Move ${row.displayName} down`}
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
                                      [primaryProgId]: !prev[primaryProgId],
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
                              <div className="px-4 py-4 border-t border-[#ECEEF1] bg-[#FAFAFB] space-y-4 text-xs sm:text-sm">
                                <div className="space-y-1">
                                  <span className="font-bold text-[#0F171E] block">Why this rank</span>
                                  <ul className="space-y-1 text-zinc-700 list-disc pl-4">
                                    {row.reasons.map((r, rIdx) => (
                                      <li key={rIdx}>{r}</li>
                                    ))}
                                  </ul>
                                </div>

                                {row.items.map((subItem) => {
                                  const cardDetails = content?.programCards?.[subItem.program.id];
                                  return (
                                    <div
                                      key={subItem.program.id}
                                      className={
                                        row.isGroupedBtech
                                          ? 'space-y-2.5 pt-3 border-t border-[#E2E5EA]'
                                          : 'space-y-2.5'
                                      }
                                    >
                                      {row.isGroupedBtech && (
                                        <p className="font-display font-bold text-[#0F171E]">
                                          {subItem.program.name}
                                          {subItem.eligibleMaths && subItem.chanceLabel
                                            ? ` · ${subItem.chanceLabel}`
                                            : ''}
                                        </p>
                                      )}

                                      {subItem.eligibleMaths && subItem.chanceDetail && (
                                        <div className="rounded-xl bg-white border border-[#E2E5EA] p-3 text-xs text-zinc-700 space-y-1">
                                          <div>
                                            <strong className="text-[#0F171E]">Chance note:</strong>{' '}
                                            {subItem.chanceDetail}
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
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {(() => {
                      const legend = buildPriorityLegend(session.modeA);
                      if (!legend.primary && !legend.secondary) return null;
                      return (
                        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs text-zinc-700 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                            {legend.primary && (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 bg-[#0F172A] text-white font-bold text-[9px] uppercase tracking-wide shrink-0 leading-none"
                                >
                                  {legend.primary.code}
                                </span>
                                <span>
                                  <strong className="text-[#0F171E]">Navy Blue ({legend.primary.code}):</strong>{' '}
                                  1st priority ({legend.primary.label})
                                </span>
                              </span>
                            )}
                            {legend.secondary && (
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  aria-hidden="true"
                                  className="inline-flex items-center justify-center rounded-md px-1.5 py-0.5 bg-[#CA8A04] text-white font-bold text-[9px] uppercase tracking-wide shrink-0 leading-none"
                                >
                                  {legend.secondary.code}
                                </span>
                                <span>
                                  <strong className="text-[#0F171E]">Deep Yellow ({legend.secondary.code}):</strong>{' '}
                                  2nd priority ({legend.secondary.label})
                                </span>
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-500 leading-snug">
                            Both circles appear only when an institute is strong in both subjects. These indicators do not change your preference order.
                          </p>
                        </div>
                      );
                    })()}

                    {evaluation.cappedPickNotices && evaluation.cappedPickNotices.length > 0 && (
                      <div className="space-y-2">
                        {Array.from(
                          new Set(evaluation.cappedPickNotices.map((capNotice) => capNotice.message))
                        ).map((msg, mIdx) => (
                          <div
                            key={mIdx}
                            className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-xs sm:text-sm font-semibold text-amber-900 leading-relaxed"
                          >
                            {msg}
                          </div>
                        ))}
                      </div>
                    )}

                    {(() => {
                      const firstPickId = session.modeA.explicitPicks?.[0];
                      if (typeof firstPickId !== 'number') return null;
                      if (evaluation.cappedPickNotices?.some((n) => n.programId === firstPickId)) {
                        return null;
                      }
                      const topPickProg = DECIDER_PROGRAMS.find((p) => p.id === firstPickId);
                      if (!topPickProg) return null;
                      const mainRank =
                        displayRows.findIndex((r) => r.programIds.includes(firstPickId)) + 1;
                      if (mainRank <= 1) return null;
                      return (
                        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 text-xs sm:text-sm font-semibold text-amber-900 leading-relaxed">
                          {LOWER_PICK_NOTE}
                        </div>
                      );
                    })()}

                    {evaluation.nearHomeNote && (
                      <div className="rounded-2xl bg-red-50 border border-red-300 p-4 text-xs sm:text-sm font-semibold text-red-700 leading-relaxed">
                        {evaluation.nearHomeNote}
                      </div>
                    )}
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
                            <span>Copied 1–{displayRows.length} Order</span>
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
                              <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
                                {resolvedSettings.counsellingNoticeLine}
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
                              {roundTab === 'float' &&
                                !/every\s+.*round|re-?select/i.test(content.counselling.floatGuide) && (
                                  <p className="text-xs text-red-700 font-semibold leading-relaxed">
                                    Important: FLOAT is not a one-time choice — log in and actively re-select FLOAT (or FREEZE) in every subsequent round after each allotment to avoid automatic withdrawal.
                                  </p>
                                )}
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
                                    {!item.eligibleMaths ? ' — Not eligible: needs Class 12 Maths' : ''}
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
                                  <strong className="block mb-1">
                                    {offerHelperResult.headingPrefix}
                                    <span className={offerHelperResult.ineligibleMaths ? 'text-red-600' : ''}>
                                      {offerHelperResult.programName}
                                    </span>
                                    {offerHelperResult.headingSuffix}
                                    {offerHelperResult.ineligibleMaths && (
                                      <span className="text-red-600"> — Not eligible: needs Class 12 Maths</span>
                                    )}
                                  </strong>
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
                                {(() => {
                                  const docs = [...content.counselling.documentChecklist];
                                  const marksLine = formatMinMarksLine(resolvedSettings);
                                  if (!docs.some((d) => /60%|55%|minimum of \d+%/i.test(d))) {
                                    docs.push(marksLine);
                                    return docs;
                                  }
                                  return docs.map((d) =>
                                    /Class 10 & Class 12 Marksheets and Passing Certificates/i.test(d) && /60%|55%|minimum of \d+%/i.test(d)
                                      ? `Class 10 & Class 12 Marksheets and Passing Certificates (${marksLine})`
                                      : d
                                  );
                                })().map((docText, i) => (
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
                                <p className="text-xs text-zinc-700 leading-relaxed font-medium">
                                  ₹{resolvedSettings.safGeneral.toLocaleString('en-IN')} for General / EWS / OBC-NCL / PwD / KM · ₹{resolvedSettings.safReserved.toLocaleString('en-IN')} for SC / ST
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
                                        {dl.dateText.replace(/Check iiseradmission\.in\s*\(TBD for 2027\)|TBD for 2027/i, formatScheduleLine(resolvedSettings))}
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
                  <div className="space-y-2.5">
                    {pdfError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-red-800"
                      >
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{pdfError}</span>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handlePreviewPdf}
                        className="inline-flex items-center gap-2 px-6 py-3 min-h-[48px] rounded-full bg-white border border-[#0F171E] hover:bg-[#F4F5F7] text-[#0F171E] text-sm font-semibold cursor-pointer transition-colors"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                        <span>Preview PDF</span>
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
                    <p className="text-xs text-zinc-500">
                      Saving answers or downloading your PDF lets the admin see your name, login email, and use of College Decider. Your PDF file is never uploaded.
                    </p>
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
