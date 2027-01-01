import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Eye,
  FileCheck2,
  FileDown,
  FileText,
  Globe,
  GraduationCap,
  Info,
  LayoutGrid,
  ListOrdered,
  Lock,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { INSTITUTES, type InstituteRecord, type PageId } from '../../data/iatxPortalData';
import {
  LightWorkspaceShell,
  type WorkspaceNavGroup,
} from '../../components/LightWorkspaceShell';
import { publicAsset } from '../../data/channelData';
import { calculateApproximateOverallRank } from '../../data/rankPredictorData';
import {
  readCachedRankPredictorConfig,
  subscribeRankPredictorConfig,
  type RankPredictorConfigRecord,
} from '../../services/rankPredictorConfig';
import { trackEvent } from '../../services/analytics';
import {
  DEFAULT_PEAK_COUNSELLING_CONFIG,
  loadPeakCounsellingConfig,
  type PeakCounsellingConfig,
} from '../../services/peakCounselling';
import { useFirebase } from '../../components/FirebaseProvider';
import { useNsicgpConfig } from '../../components/NsicgpConfigProvider';
import { PeakEnrollModal } from '../../components/PeakEnrollModal';
import { subscribeRoadmapConfig } from '../roadmapGenerator/storage';
import {
  AdmissionAdmitIllo,
  GuidedStartIllo,
  PrivacyShieldIllo,
} from '../../components/EduIllustrations';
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
import {
  DARK_BLUE_FIRST_PICK_HEX,
  FIRST_PICK_LEGEND_TEXT,
  getExplicitPickContradictions,
  getExplicitPickRating,
  getFirstPickDisplayState,
  isHighReputationProgram,
  MAX_EXPLICIT_PICKS,
} from './explicitPickRules';
import { PdfA4Preview } from './PdfA4Preview';
import { getStudentApprovalStageTheme } from './resubmitUi';
import { generateCounsellingCode } from './reportNarratives';
import {
  isLegacyHashCode,
  issueOrAdvanceCounsellingCode,
  loadMyDeciderCodeRecord,
} from './counsellingCode';
import {
  BEFORE_EXAM_NOTICE_BODY,
  BEFORE_EXAM_NOTICE_HEADING,
  buildDeciderReportModel,
} from './reportModel';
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
  deleteMyAllDeciderFirestoreData,
  loadDeciderAccessConfig,
  loadLocalDeciderDraft,
  loadMyDeciderSubmission,
  recordDeciderUsage,
  saveLocalDeciderDraft,
  saveMyDeciderSubmission,
  subscribePremiumDeciderContent,
} from './storage';
import {
  loadMyDeciderRecord,
  saveMyDeciderSlot,
  reconstructSessionFromSlot,
} from './system3Storage';
import {
  archiveGeneratedPdf,
  deleteMyRemoteArchives,
  isValidConsentRecord,
  loadMyArchiveConsent,
  loadMyArchiveConsentStrict,
  MANDATORY_CONSENT_NOTICE,
  PENDING_DELETION_STUDENT_MSG,
  REQUIRED_CONSENT_VERSION,
  saveMyArchiveConsent,
} from './archiveService';
import {
  areSubmissionAnswersEqual,
  DEFAULT_WORKFLOW_CONFIG,
  hasActiveWebsiteAccess,
  hasAnyWebsiteAccessRecord,
  isWebsiteAccessPausedForResubmit,
  loadCounsellingWorkflowConfig,
  loadMyCounsellingRequest,
  requestCounsellingResubmit,
  studentMarkWebsiteAccessSeen,
  studentSetDeliveryPref,
  submitCounsellingRequest,
  type CounsellingRequestRecord,
  type CounsellingWorkflowConfig,
} from './workflowService';
import { MyGuidancePdfPanel } from './MyGuidancePdfPanel';
import {
  buildStudentCounsellingAlerts,
  getUnreadEvents,
  markEventIdsSeen,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../../services/localNotifications';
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

import {
  AlternateCareerGuidancePanel,
  consumeCollegeDeciderSectionRequest,
  DoxDocumentListPanel,
} from './ExtraFeaturePanels';

interface CollegeDeciderFlowProps {
  onNavigatePage: (page: PageId) => void;
}

type FlowStage =
  | 'mode_picker'
  | 'confirm_session'
  | 'mode_a_quiz'
  | 'privacy_gate'
  | 'mode_b_quiz'
  | 'approval_submit'
  | 'my_guidance_pdf'
  | 'dox_documents'
  | 'alternate_careers'
  | 'results';

type RoundTab = 'float' | 'freeze' | 'reject' | 'withdraw';

const TOTAL_MODE_A_STEPS = 18;
const TOTAL_MODE_B_STEPS = 18;

const OFFICIAL_PORTAL_URL = 'https://www.iiseradmission.in';
const IISER_INSTITUTES: InstituteRecord[] = INSTITUTES.filter(
  (inst) => inst.category === 'iiser'
);

function getInstituteHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function DeciderIiserLogoChip({
  institute,
  zIndex,
}: {
  institute: InstituteRecord;
  zIndex: number;
}) {
  const [srcIdx, setSrcIdx] = useState(0);
  const domain = getInstituteHostname(institute.officialUrl);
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
    explicitPickRatings:
      modeA.explicitPickRatings && Object.keys(modeA.explicitPickRatings).length > 0
        ? Object.entries(modeA.explicitPickRatings)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([id, rating]) => `${id}:${rating}`)
            .join(',')
        : 'none',
    explicitPickConditionAccepted:
      modeA.explicitPickConditionAccepted === true
        ? 'accepted'
        : modeA.explicitPickConditionAccepted === false
          ? 'declined'
          : 'unconfirmed',
    explicitPickCriteriaAcknowledged:
      modeA.explicitPickCriteriaAcknowledged === true ? 'yes' : 'no',
    explicitPickPlacementChoice: modeA.explicitPickPlacementChoice || 'none',
    explicitPickSubWarningAck: modeA.explicitPickSubWarningAck === true ? 'yes' : 'no',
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
    isAdmin,
    adminReady,
    hasActiveSubscription,
    openAuthModal,
    refreshSubscriptions,
  } = useFirebase();

  const [roadmapConfig, setRoadmapConfig] = useState<{ enabled: boolean }>({ enabled: false });

  useEffect(() => {
    const unsub = subscribeRoadmapConfig((cfg) => {
      setRoadmapConfig({ enabled: cfg.enabled });
    });
    return () => unsub();
  }, []);

  const showRoadmapBtn = roadmapConfig.enabled || isAdmin;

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
    !authReady || !accessLoaded || (Boolean(user) && (!profileReady || !subscriptionsLoaded || !adminReady));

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
        isAdmin,
        accessConfig,
      }),
    [authReady, profileReady, subscriptionsLoaded, accessLoaded, user, accountStatus, isSubscriber, isAdmin, accessConfig]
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

  // Consume one-shot entry request from Counselling page feature cards
  useEffect(() => {
    const targetSection = consumeCollegeDeciderSectionRequest();
    if (targetSection) {
      setStage(targetSection);
    }
  }, []);
  const [modeAStep, setModeAStep] = useState(0); // 0..17
  const [modeBStep, setModeBStep] = useState(0); // 0..17
  const [stateFilter, setStateFilter] = useState('');
  const [noMathsAckByStep, setNoMathsAckByStep] = useState<Record<number, boolean>>({});
  const [secondaryNotSureSelected, setSecondaryNotSureSelected] = useState(false);
  const [explicitPicksNoneSelected, setExplicitPicksNoneSelected] = useState(false);
  const [subPopupOpen, setSubPopupOpen] = useState(false);
  const [warningPopupOpen, setWarningPopupOpen] = useState(false);
  const [warningPopupChecked, setWarningPopupChecked] = useState(false);
  const [mobilePickerExpanded, setMobilePickerExpanded] = useState(false);
  const [lockedStickerError, setLockedStickerError] = useState(false);
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [peakConfig, setPeakConfig] = useState<PeakCounsellingConfig>(
    DEFAULT_PEAK_COUNSELLING_CONFIG
  );
  const { priceLabel } = useNsicgpConfig();

  useEffect(() => {
    if (checkingAccess || isEligible) return;
    let active = true;
    loadPeakCounsellingConfig()
      .then((cfg) => {
        if (active) setPeakConfig(cfg);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [checkingAccess, isEligible]);

  const [content, setContent] = useState<PremiumDeciderContent | null>(null);
  const [contentLoading, setContentLoading] = useState(false);
  const [hasCloudRecord, setHasCloudRecord] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatusMsg, setCloudStatusMsg] = useState<string | null>(null);
  const [hasValidConsent, setHasValidConsent] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [workflowConfig, setWorkflowConfig] = useState<CounsellingWorkflowConfig>(
    DEFAULT_WORKFLOW_CONFIG
  );
  const [approvalRequests, setApprovalRequests] = useState<
    Partial<Record<DeciderMode, CounsellingRequestRecord | null>>
  >({});
  const [predictorConfig, setPredictorConfig] = useState<RankPredictorConfigRecord>(() =>
    readCachedRankPredictorConfig()
  );

  useEffect(() => {
    return subscribeRankPredictorConfig((nextCfg) => {
      setPredictorConfig(nextCfg);
    });
  }, []);
  const [approvalSubmitting, setApprovalSubmitting] = useState(false);
  const [resubmitRequesting, setResubmitRequesting] = useState(false);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [studentResubmitConfirm, setStudentResubmitConfirm] = useState<{
    kind: 'request_unlock' | 'send_staged_answers' | 'direct_resubmit';
    mode: DeciderMode;
  } | null>(null);
  const [studentResubmitConfirmError, setStudentResubmitConfirmError] = useState<string | null>(null);
  const [approvalJustSubmitted, setApprovalJustSubmitted] = useState(false);
  const [deliveryPrefSaving, setDeliveryPrefSaving] = useState(false);
  const [notifTick, setNotifTick] = useState(0);

  useEffect(() => {
    if (!studentResubmitConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !approvalSubmitting && !resubmitRequesting) {
        setStudentResubmitConfirm(null);
        setStudentResubmitConfirmError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studentResubmitConfirm, approvalSubmitting, resubmitRequesting]);

  useEffect(() => {
    const onNotifUpdate = () => setNotifTick((t) => t + 1);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotifUpdate);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onNotifUpdate);
  }, []);

  // Results UI states
  const [expandedCardIds, setExpandedCardIds] = useState<Record<number, boolean>>({});
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [roundTab, setRoundTab] = useState<RoundTab>('float');
  const [offeredProgramId, setOfferedProgramId] = useState<number>(0);
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isShortKeyboardOpen, setIsShortKeyboardOpen] = useState(false);
  const cancelDeleteBtnRef = useRef<HTMLButtonElement | null>(null);
  const quizCardRef = useRef<HTMLElement | null>(null);
  const quizBodyRef = useRef<HTMLDivElement | null>(null);
  const savedCloudCodeRef = useRef<string | null>(null);
  const legacyCodeRef = useRef<string | undefined>(undefined);
  const pendingEditRevisionRef = useRef<{ before_exam: boolean; after_exam: boolean }>({
    before_exam: false,
    after_exam: false,
  });
  const codeBusyRef = useRef(false);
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
    setWarningPopupOpen(false);
    setSubPopupOpen(false);
    setMobilePickerExpanded(false);
    if (modeAStep === 12 || modeBStep === 12) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      quizBodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [modeAStep, modeBStep]);

  // Exit dialogs, delete confirmation, or PDF preview on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteConfirmOpen) {
          setDeleteConfirmOpen(false);
        } else if (subPopupOpen) {
          setSubPopupOpen(false);
        } else if (warningPopupOpen) {
          setWarningPopupOpen(false);
        } else if (pdfPreviewOpen) {
          setPdfPreviewOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteConfirmOpen, pdfPreviewOpen, warningPopupOpen, subPopupOpen]);

  // Focus the Cancel button when the single delete confirmation dialog opens
  useEffect(() => {
    if (deleteConfirmOpen) {
      window.setTimeout(() => cancelDeleteBtnRef.current?.focus(), 0);
    }
  }, [deleteConfirmOpen]);

  // Unstick the bottom quiz action bar while a phone software keyboard shrinks the viewport
  useEffect(() => {
    const checkViewport = () => {
      const vv = window.visualViewport;
      const effectiveHeight = vv ? vv.height : window.innerHeight;
      const activeTag = document.activeElement?.tagName;
      const inputFocused =
        activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      setIsShortKeyboardOpen(Boolean(inputFocused && effectiveHeight < 520));
    };
    checkViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', checkViewport);
    window.addEventListener('resize', checkViewport);
    document.addEventListener('focusin', checkViewport);
    document.addEventListener('focusout', checkViewport);
    return () => {
      vv?.removeEventListener('resize', checkViewport);
      window.removeEventListener('resize', checkViewport);
      document.removeEventListener('focusin', checkViewport);
      document.removeEventListener('focusout', checkViewport);
    };
  }, []);

  // Subscribe to live Firestore settings/content (single onSnapshot listener) & load user's cloud submission once
  useEffect(() => {
    if (!isEligible || !uid) {
      setContent(null);
      setHasCloudRecord(false);
      setHasValidConsent(false);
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

    void Promise.all([
      loadMyDeciderSubmission(uid).catch(() => null),
      loadMyDeciderRecord(uid).catch(() => null),
      loadMyDeciderCodeRecord(uid).catch(() => null),
      loadMyArchiveConsent(uid).catch(() => null),
      loadCounsellingWorkflowConfig(true).catch(() => DEFAULT_WORKFLOW_CONFIG),
      loadMyCounsellingRequest(uid, 'before_exam').catch(() => null),
      loadMyCounsellingRequest(uid, 'after_exam').catch(() => null),
    ]).then(([existingSub, deciderRec, codeRec, consentRec, wfConfig, beReq, aeReq]) => {
      if (!active) return;
      const exists = Boolean(existingSub || deciderRec?.be || deciderRec?.ae);
      const validConsent = isValidConsentRecord(consentRec);
      setHasCloudRecord(exists || Boolean(beReq) || Boolean(aeReq));
      setHasValidConsent(validConsent);
      setWorkflowConfig(wfConfig);
      setApprovalRequests({ before_exam: beReq, after_exam: aeReq });

      const legacyFromSub = isLegacyHashCode(existingSub?.counsellingCode)
        ? existingSub?.counsellingCode?.trim()
        : undefined;
      const legacyCode = codeRec?.legacyCode || legacyFromSub;
      legacyCodeRef.current = legacyCode;

      const beCode =
        codeRec?.beforeExamLatestCode ||
        existingSub?.beforeExamCode ||
        deciderRec?.be?.counsellingCode;
      const aeCode =
        codeRec?.afterExamLatestCode ||
        existingSub?.afterExamCode ||
        deciderRec?.ae?.counsellingCode;

      if (beCode || aeCode || legacyCode || existingSub?.counsellingCode) {
        setSession((prev) => {
          const nextActive =
            prev.mode === 'before_exam'
              ? beCode || prev.beforeExamCode || legacyCode || existingSub?.counsellingCode
              : aeCode || prev.afterExamCode || legacyCode || existingSub?.counsellingCode;
          if (nextActive) savedCloudCodeRef.current = nextActive;
          return {
            ...prev,
            ...(beCode ? { beforeExamCode: beCode } : {}),
            ...(aeCode ? { afterExamCode: aeCode } : {}),
            ...(nextActive ? { counsellingCode: nextActive } : {}),
            ...(!validConsent ? { saveToCloudAgreed: null, archiveConsentVersion: undefined } : {}),
          };
        });
      } else {
        savedCloudCodeRef.current = null;
      }

      // Prevent an old browser draft or pre-consent record from auto-uploading before accepting the current notice.
      if (!exists || !validConsent) {
        setSession((prev) =>
          prev.saveToCloudAgreed === true || (!validConsent && prev.archiveConsentVersion)
            ? { ...prev, saveToCloudAgreed: null, archiveConsentVersion: undefined }
            : prev
        );
      }
    });

    return () => {
      active = false;
      unsubscribeContent();
    };
  }, [isEligible, uid]);

  // Fixed & already-submitted College Decider results must never shift when Rank Predictor config updates.
  // Only unsubmitted live previews receive the live Rank Predictor reference tables.
  const isUnsubmittedLivePreview = !approvalRequests[session.mode];

  const evaluation = useMemo(
    () =>
      evaluateCollegeDecider({
        mode: session.mode,
        modeA: session.modeA,
        modeB: session.modeB,
        tagMatrix: content?.tagMatrix,
        customOrderIds: session.customOrderIds,
        customOrderRulesVersion: session.customOrderRulesVersion,
        ...(isUnsubmittedLivePreview
          ? {
              predictorPrograms: predictorConfig.programs,
              marksRankPoints: predictorConfig.marksRankPoints,
            }
          : {}),
      }),
    [
      session.mode,
      session.modeA,
      session.modeB,
      content?.tagMatrix,
      session.customOrderIds,
      session.customOrderRulesVersion,
      isUnsubmittedLivePreview,
      predictorConfig.programs,
      predictorConfig.marksRankPoints,
    ]
  );

  const displayRows = useMemo(
    () => buildDisplayRows(evaluation.ordered, session.modeA),
    [evaluation.ordered, session.modeA]
  );

  const firstPickDisplay = useMemo(
    () => getFirstPickDisplayState({ modeA: session.modeA, displayRows }),
    [session.modeA, displayRows]
  );

  const reportModel = useMemo(
    () => (pdfPreviewOpen ? buildDeciderReportModel({ session, evaluation, content }) : null),
    [pdfPreviewOpen, session, evaluation, content]
  );

  const unreadDeciderAlerts = useMemo(() => {
    if (!uid) return [];
    const allAlerts = buildStudentCounsellingAlerts(
      [approvalRequests.before_exam ?? null, approvalRequests.after_exam ?? null],
      user?.email
    );
    const unreadIds = new Set(
      getUnreadEvents(uid, 'student_counselling', allAlerts, false).map((e) => e.id)
    );
    return allAlerts.filter((a) => unreadIds.has(a.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, approvalRequests.before_exam, approvalRequests.after_exam, user?.email, notifTick]);

  const unreadByMode = useMemo(
    () => ({
      before_exam: unreadDeciderAlerts.filter((a) => a.mode === 'before_exam'),
      after_exam: unreadDeciderAlerts.filter((a) => a.mode === 'after_exam'),
    }),
    [unreadDeciderAlerts]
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
    if (!uid || !hasValidConsent || !nextSession.saveToCloudAgreed) return;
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
    const modeActiveCode =
      nextSession.mode === 'before_exam'
        ? nextSession.beforeExamCode || nextSession.counsellingCode
        : nextSession.afterExamCode || nextSession.counsellingCode;
    const code = modeActiveCode || generateCounsellingCode(nextSession);
    const preservedCounsellingCode = legacyCodeRef.current || code;
    if (!nextSession.counsellingCode) {
      nextSession = { ...nextSession, counsellingCode: code };
      setSession((prev) => ({ ...prev, counsellingCode: code }));
    }
    try {
      if (workflowConfig.deliveryMode === 'system_3') {
        await saveMyDeciderSlot({
          uid,
          email: user?.email || '',
          session: nextSession,
        });
      } else {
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
          counsellingCode: preservedCounsellingCode,
          ...(nextSession.beforeExamCode ? { beforeExamCode: nextSession.beforeExamCode } : {}),
          ...(nextSession.afterExamCode ? { afterExamCode: nextSession.afterExamCode } : {}),
        });
      }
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
    if (chosen === 'before_exam' && resolvedSettings.disableBeforeExam) {
      return;
    }
    if (uid && unreadByMode[chosen].length > 0) {
      markEventIdsSeen(
        uid,
        unreadByMode[chosen].map((a) => a.id)
      );
    }
    setPendingMode(chosen);
    setStage('confirm_session');
  };

  const ensureModeCounsellingCode = async (
    targetSession: DeciderSessionState,
    isEditRevision: boolean
  ): Promise<DeciderSessionState> => {
    if (!uid || !isEligible || codeBusyRef.current) {
      return targetSession;
    }
    const mode = targetSession.mode;
    const existingForMode =
      mode === 'before_exam' ? targetSession.beforeExamCode : targetSession.afterExamCode;
    if (existingForMode && !isEditRevision) {
      return targetSession.counsellingCode === existingForMode
        ? targetSession
        : { ...targetSession, counsellingCode: existingForMode };
    }
    codeBusyRef.current = true;
    try {
      const issued = await issueOrAdvanceCounsellingCode({
        uid,
        mode,
        isEditRevision,
        existingLegacyCode: legacyCodeRef.current,
      });
      pendingEditRevisionRef.current[mode] = false;
      const updatedSession: DeciderSessionState = {
        ...targetSession,
        ...(mode === 'before_exam'
          ? { beforeExamCode: issued.activeCode }
          : { afterExamCode: issued.activeCode }),
        counsellingCode: issued.activeCode,
      };
      setSession((prev) => ({
        ...prev,
        ...(issued.record.beforeExamLatestCode
          ? { beforeExamCode: issued.record.beforeExamLatestCode }
          : {}),
        ...(issued.record.afterExamLatestCode
          ? { afterExamCode: issued.record.afterExamLatestCode }
          : {}),
        ...(prev.mode === mode ? { counsellingCode: issued.activeCode } : {}),
      }));
      return updatedSession;
    } catch {
      setCloudStatusMsg('Could not issue a sequential code right now; keeping your current code.');
      return targetSession;
    } finally {
      codeBusyRef.current = false;
    }
  };

  const handleConfirmSessionStart = () => {
    if (!pendingMode) return;
    void trackEvent('college_decider_started', { mode: pendingMode });
    setSecondaryNotSureSelected(false);
    setExplicitPicksNoneSelected(false);
    const existingForMode =
      pendingMode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
    if (existingForMode) {
      pendingEditRevisionRef.current[pendingMode] = true;
    }
    setSession((prev) => ({
      ...prev,
      mode: pendingMode,
      counsellingCode:
        pendingMode === 'before_exam'
          ? prev.beforeExamCode || legacyCodeRef.current || prev.counsellingCode
          : prev.afterExamCode || legacyCodeRef.current || prev.counsellingCode,
    }));
    setConsentChecked(false);
    setConsentError(null);
    setStage('privacy_gate');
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

  const patchModeA = (patch: Partial<ModeAAnswers>) => {
    setSession((prev) => ({
      ...prev,
      customOrderIds: null,
      customOrderRulesVersion: CURRENT_DECIDER_RULES_VERSION,
      modeA: {
        ...prev.modeA,
        ...patch,
      },
    }));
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
    const modeSession: DeciderSessionState = { ...session, mode: 'before_exam' };
    if (workflowConfig.deliveryMode === 'admin_approval') {
      setSession(modeSession);
      setApprovalError(null);
      setApprovalJustSubmitted(false);
      setStage('approval_submit');
      return;
    }
    setStage('results');
    const isRev = Boolean(modeSession.beforeExamCode && pendingEditRevisionRef.current.before_exam);
    const issuedSession = await ensureModeCounsellingCode(modeSession, isRev);
    if (issuedSession.saveToCloudAgreed) {
      await persistSubmissionIfAgreed(issuedSession);
    }
  };

  const handleFinishModeB = async () => {
    void trackEvent('college_decider_completed', { mode: 'after_exam' });
    const modeSession: DeciderSessionState = { ...session, mode: 'after_exam' };
    if (workflowConfig.deliveryMode === 'admin_approval') {
      setSession(modeSession);
      setApprovalError(null);
      setApprovalJustSubmitted(false);
      setStage('approval_submit');
      return;
    }
    setStage('results');
    const isRev = Boolean(modeSession.afterExamCode && pendingEditRevisionRef.current.after_exam);
    const issuedSession = await ensureModeCounsellingCode(modeSession, isRev);
    await persistSubmissionIfAgreed(issuedSession);
  };

  const formatStudentPermissionError = (
    err: unknown,
    action: string
  ): string => {
    const rawMsg = err instanceof Error ? err.message : '';
    let parsed: { error?: string; path?: string; operationType?: string } | null = null;
    if (rawMsg.startsWith('{')) {
      try {
        parsed = JSON.parse(rawMsg) as { error?: string; path?: string; operationType?: string };
      } catch {
        parsed = null;
      }
    }
    const errText = parsed?.error || rawMsg;
    const targetPath = parsed?.path || '';
    const isPermError =
      /missing or insufficient permissions|permission-denied/i.test(errText) ||
      /missing or insufficient permissions|permission-denied/i.test(rawMsg);

    if (!isPermError) {
      return rawMsg || `Could not ${action}. Please try again.`;
    }
    console.error('[CollegeDecider] Permission denied while attempting to ' + action, {
      path: targetPath || 'unknown',
      operationType: parsed?.operationType || 'unknown',
      error: errText,
    });
    if (!user?.emailVerified) {
      return `Cannot ${action}: your email address is not verified yet. Verify your email and try again.`;
    }
    if (accountStatus === 'suspended') {
      return `Cannot ${action}: this account is currently suspended. Contact support to restore access.`;
    }
    if (!isEligible) {
      return `Cannot ${action}: active subscriber, allowlist, or admin access is missing for your account.`;
    }
    if (!hasValidConsent || targetPath.includes('collegeDeciderConsents')) {
      return `Cannot ${action}: your privacy & storage consent record is missing. Please confirm the privacy consent gate again.`;
    }
    if (targetPath.includes('collegeDeciderCodes') || targetPath.includes('collegeDeciderCounters')) {
      return `Cannot ${action}: your counselling code could not be updated right now. Please refresh the page and try again.`;
    }
    if (targetPath.includes('counsellingRequests')) {
      return `Cannot ${action}: your guidance request could not be saved right now. Please refresh the page and try again.`;
    }
    return `Cannot ${action}: access was denied for your current session. Please refresh the page and try again.`;
  };

  const handleSubmitApprovalRequest = async (): Promise<boolean> => {
    if (!uid || !user?.email) {
      const msg = 'Please sign in with a verified email account to submit your request.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!user.emailVerified) {
      const msg = 'Please verify your email address before submitting your guidance request.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (accountStatus === 'suspended') {
      const msg = 'Your account is currently suspended and cannot submit guidance requests.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!isEligible) {
      const msg = 'Active subscriber, allowlist, or admin access is required to submit a guidance request.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!isAdmin && !hasValidConsent) {
      setPendingMode(session.mode);
      setConsentChecked(false);
      setConsentError('Privacy & storage consent is required before submitting your guidance request.');
      setStudentResubmitConfirm(null);
      setStage('privacy_gate');
      return false;
    }
    setApprovalSubmitting(true);
    setApprovalError(null);
    setStudentResubmitConfirmError(null);
    try {
      const { record: liveConsent, readError: consentReadError } = await loadMyArchiveConsentStrict(uid);
      if (consentReadError && !isAdmin) {
        const msg = formatStudentPermissionError(consentReadError, 'verify privacy consent');
        setApprovalError(msg);
        setStudentResubmitConfirmError(msg);
        return false;
      }
      if (!isAdmin && !isValidConsentRecord(liveConsent)) {
        setHasValidConsent(false);
        setPendingMode(session.mode);
        setConsentChecked(false);
        setConsentError('Your privacy & storage consent record was not found (or was deleted). Please confirm below to continue.');
        setStudentResubmitConfirm(null);
        setStage('privacy_gate');
        return false;
      }
      if (isAdmin && !isValidConsentRecord(liveConsent)) {
        void saveMyArchiveConsent(uid).catch(() => {});
      }
      const mode = session.mode;
      const existingReq = approvalRequests[mode] ?? null;
      const fallbackCode =
        existingReq?.counsellingCode ||
        (mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode) ||
        generateCounsellingCode({ ...session, mode });
      const studentName =
        session.modeB.studentName.trim() || user.displayName?.trim() || 'Aspirant';
      const savedReq = await submitCounsellingRequest({
        userId: uid,
        studentName,
        studentEmail: user.email,
        mode,
        counsellingCode: fallbackCode,
        modeA: session.modeA,
        modeB: session.modeB,
        customOrderIds: session.customOrderIds,
      });
      setApprovalRequests((prev) => ({ ...prev, [mode]: savedReq }));
      setSession((prev) => ({
        ...prev,
        ...(mode === 'before_exam'
          ? { beforeExamCode: savedReq.counsellingCode }
          : { afterExamCode: savedReq.counsellingCode }),
        ...(prev.mode === mode ? { counsellingCode: savedReq.counsellingCode } : {}),
      }));
      setHasCloudRecord(true);
      setApprovalJustSubmitted(
        savedReq.lastSubmitAction === 'created' ||
          savedReq.lastSubmitAction === 'direct_updated'
      );
      pendingEditRevisionRef.current[mode] = false;
      void recordDeciderUsage({
        uid,
        studentName,
        email: user.email,
        pdfDownloaded: false,
      });
      if (savedReq.lastSubmitAction === 'staged_update') {
        setCloudStatusMsg(
          'New answers saved & resubmit request sent! Your previous submission remains active until the admin approves.'
        );
      } else if (savedReq.lastSubmitAction === 'requested_plain') {
        setCloudStatusMsg(
          'Resubmit request sent — no changed answers detected, waiting for admin approval.'
        );
      } else if (savedReq.lastSubmitAction === 'unlock_closed_noop') {
        setCloudStatusMsg(
          `No changes detected — your existing submission (Rev #${savedReq.revisionNumber}) remains active.`
        );
      } else if (savedReq.lastSubmitAction === 'direct_updated') {
        setCloudStatusMsg(
          `Your updated submission (Rev #${savedReq.revisionNumber}) has been saved for admin review.`
        );
      } else {
        setCloudStatusMsg('Your counselling guide request has been saved in our database.');
      }
      return true;
    } catch (err) {
      const msg = formatStudentPermissionError(err, 'save your guidance request');
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    } finally {
      setApprovalSubmitting(false);
    }
  };

  const handleRequestResubmit = async (targetMode?: DeciderMode): Promise<boolean> => {
    const modeToRequest = targetMode ?? session.mode;
    if (!uid || !user?.email) {
      const msg = 'Please sign in with a verified email account to request a resubmit.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!user.emailVerified) {
      const msg = 'Please verify your email address before requesting a resubmit.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (accountStatus === 'suspended') {
      const msg = 'Your account is currently suspended and cannot request a resubmit.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!isEligible) {
      const msg = 'Active subscriber, allowlist, or admin access is required to request a resubmit.';
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    }
    if (!isAdmin && !hasValidConsent) {
      setPendingMode(modeToRequest);
      setConsentChecked(false);
      setConsentError('Privacy & storage consent is required before requesting a resubmit.');
      setStudentResubmitConfirm(null);
      setStage('privacy_gate');
      return false;
    }
    setResubmitRequesting(true);
    setApprovalError(null);
    setStudentResubmitConfirmError(null);
    try {
      const { record: liveConsent, readError: consentReadError } = await loadMyArchiveConsentStrict(uid);
      if (consentReadError && !isAdmin) {
        const msg = formatStudentPermissionError(consentReadError, 'verify privacy consent');
        setApprovalError(msg);
        setStudentResubmitConfirmError(msg);
        return false;
      }
      if (!isAdmin && !isValidConsentRecord(liveConsent)) {
        setHasValidConsent(false);
        setPendingMode(modeToRequest);
        setConsentChecked(false);
        setConsentError('Your privacy & storage consent record was not found (or was deleted). Please confirm below to continue.');
        setStudentResubmitConfirm(null);
        setStage('privacy_gate');
        return false;
      }
      if (isAdmin && !isValidConsentRecord(liveConsent)) {
        void saveMyArchiveConsent(uid).catch(() => {});
      }
      if (unreadByMode[modeToRequest].length > 0) {
        markEventIdsSeen(
          uid,
          unreadByMode[modeToRequest].map((a) => a.id)
        );
      }
      const updated = await requestCounsellingResubmit({ userId: uid, mode: modeToRequest });
      setApprovalRequests((prev) => ({ ...prev, [modeToRequest]: updated }));
      setCloudStatusMsg(
        'Resubmit request sent to the admin. You can still reopen the quiz and attach updated answers while waiting.'
      );
      return true;
    } catch (err) {
      const msg = formatStudentPermissionError(err, 'send your resubmit request');
      setApprovalError(msg);
      setStudentResubmitConfirmError(msg);
      return false;
    } finally {
      setResubmitRequesting(false);
    }
  };

  const handleConfirmStudentResubmit = async () => {
    if (!studentResubmitConfirm) return;
    const { kind, mode } = studentResubmitConfirm;
    const ok =
      kind === 'request_unlock'
        ? await handleRequestResubmit(mode)
        : await handleSubmitApprovalRequest();
    if (ok) {
      setStudentResubmitConfirm(null);
      setStudentResubmitConfirmError(null);
    }
  };

  const handleMovePreference = (rowIndex: number, direction: -1 | 1) => {
    const targetIdx = rowIndex + direction;
    if (targetIdx < 0 || targetIdx >= displayRows.length) return;
    const nextOrder = moveDisplayRow(displayRows, rowIndex, direction);

    const existingForMode =
      session.mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
    if (existingForMode) {
      pendingEditRevisionRef.current[session.mode] = true;
    }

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
      const [firestoreResult, remoteResult] = await Promise.all([
        deleteMyAllDeciderFirestoreData(uid),
        deleteMyRemoteArchives(),
      ]);
      setHasCloudRecord(false);
      setHasValidConsent(false);
      setConsentChecked(false);
      setApprovalRequests({});
      setApprovalJustSubmitted(false);
      setApprovalError(null);
      pendingEditRevisionRef.current = { before_exam: false, after_exam: false };
      setSession((prev) => ({
        ...prev,
        saveToCloudAgreed: null,
        archiveConsentVersion: undefined,
      }));
      if (!firestoreResult.ok || remoteResult.status !== 'deleted') {
        setCloudStatusMsg(PENDING_DELETION_STUDENT_MSG);
      } else {
        setCloudStatusMsg('Your saved data has been deleted from our database.');
      }
    } catch {
      setCloudStatusMsg(PENDING_DELETION_STUDENT_MSG);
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

  const handlePreviewPdf = async () => {
    setPdfError(null);
    const modeExisting =
      session.mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
    const needsIssue = !modeExisting || pendingEditRevisionRef.current[session.mode];
    const activeSession = needsIssue
      ? await ensureModeCounsellingCode(
          session,
          Boolean(modeExisting && pendingEditRevisionRef.current[session.mode])
        )
      : session;
    const withFallback = activeSession.counsellingCode
      ? activeSession
      : { ...activeSession, counsellingCode: generateCounsellingCode(activeSession) };
    if (
      uid &&
      hasValidConsent &&
      withFallback.saveToCloudAgreed === true &&
      (needsIssue || !savedCloudCodeRef.current)
    ) {
      void persistSubmissionIfAgreed(withFallback);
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
    const modeExisting =
      session.mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
    const needsIssue = !modeExisting || pendingEditRevisionRef.current[session.mode];
    const issuedSession = needsIssue
      ? await ensureModeCounsellingCode(
          session,
          Boolean(modeExisting && pendingEditRevisionRef.current[session.mode])
        )
      : session;
    const activeSession = issuedSession.counsellingCode
      ? issuedSession
      : { ...issuedSession, counsellingCode: generateCounsellingCode(issuedSession) };
    if (
      uid &&
      hasValidConsent &&
      activeSession.saveToCloudAgreed === true &&
      (needsIssue || !savedCloudCodeRef.current)
    ) {
      void persistSubmissionIfAgreed(activeSession);
    }
    try {
      void trackEvent('college_decider_report_downloaded', { format: 'pdf', mode: activeSession.mode });
      const { downloadAndReturnDeciderPdfBlob } = await import('./reportGenerator');
      const { blob, filename } = await downloadAndReturnDeciderPdfBlob({
        session: activeSession,
        evaluation,
        content: contentRef.current,
      });
      if (uid && user?.email) {
        void recordDeciderUsage({
          uid,
          studentName: activeSession.modeB.studentName || user.displayName || 'Aspirant',
          email: user.email,
          pdfDownloaded: true,
        });
      }
      if (uid && hasValidConsent && activeSession.saveToCloudAgreed === true) {
        void archiveGeneratedPdf({
          uid,
          mode: activeSession.mode,
          counsellingCode: activeSession.counsellingCode || generateCounsellingCode(activeSession),
          studentName: activeSession.modeB.studentName || user?.displayName || 'Aspirant',
          filename,
          pdfBlob: blob,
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

  const isQuestion13 =
    !pdfPreviewOpen &&
    ((stage === 'mode_a_quiz' && modeAStep === 12) ||
      (stage === 'mode_b_quiz' && modeBStep === 12));

  const canOpenResults =
    isEligible && (stage === 'results' || Boolean(session.modeA.hasClass12Maths));
  const activeModeReq = approvalRequests[session.mode] ?? null;
  const beforeExamWebReq =
    hasAnyWebsiteAccessRecord(approvalRequests.before_exam) ||
    isWebsiteAccessPausedForResubmit(approvalRequests.before_exam)
      ? approvalRequests.before_exam!
      : null;
  const afterExamWebReq =
    hasAnyWebsiteAccessRecord(approvalRequests.after_exam) ||
    isWebsiteAccessPausedForResubmit(approvalRequests.after_exam)
      ? approvalRequests.after_exam!
      : null;
  const hasWebsitePdfAccess = Boolean(beforeExamWebReq || afterExamWebReq);
  const activeWebsiteReqs = useMemo(
    () =>
      [beforeExamWebReq, afterExamWebReq].filter(
        (r): r is CounsellingRequestRecord => Boolean(r && hasActiveWebsiteAccess(r))
      ),
    [beforeExamWebReq, afterExamWebReq]
  );
  const hasUnseenWebsiteAccess = useMemo(
    () =>
      activeWebsiteReqs.some(
        (r) =>
          !r.websiteAccessSeenAt ||
          unreadDeciderAlerts.some(
            (a) => a.kind === 'website_access_granted' && a.mode === r.mode
          )
      ),
    [activeWebsiteReqs, unreadDeciderAlerts]
  );
  const isCurrentModeLocked = hasActiveWebsiteAccess(activeModeReq);

  const openMyGuidancePdf = () => {
    if (!hasWebsitePdfAccess) return;
    setPdfPreviewOpen(false);
    setStage('my_guidance_pdf');
    if (uid) {
      const idsToMark = unreadDeciderAlerts
        .filter((a) => a.kind === 'website_access_granted')
        .map((a) => a.id);
      if (idsToMark.length > 0) markEventIdsSeen(uid, idsToMark);
      const unseenActive = activeWebsiteReqs.filter((r) => !r.websiteAccessSeenAt);
      if (unseenActive.length > 0) {
        for (const r of unseenActive) {
          void studentMarkWebsiteAccessSeen({ userId: uid, mode: r.mode });
        }
        setApprovalRequests((prev) => {
          const next = { ...prev };
          for (const r of unseenActive) {
            if (next[r.mode]) {
              next[r.mode] = { ...next[r.mode]!, websiteAccessSeenAt: new Date() };
            }
          }
          return next;
        });
      }
    }
  };

  const canOpenRequestStatus =
    isEligible && (stage === 'approval_submit' || Boolean(activeModeReq));
  const canPreviewPdf = isEligible && stage === 'results';

  const activeReqStatusText = activeModeReq
    ? activeModeReq.status === 'sent'
      ? 'Sent'
      : activeModeReq.status === 'in_review'
        ? 'In Review'
        : 'Pending'
    : undefined;

  const activeReqStatusTone: 'success' | 'neutral' | 'warning' | undefined = activeModeReq
    ? activeModeReq.status === 'sent'
      ? 'success'
      : activeModeReq.status === 'in_review'
        ? 'neutral'
        : 'warning'
    : undefined;

  const resultsJumpLinks =
    stage === 'results' && !pdfPreviewOpen
      ? [
          ...(session.mode === 'after_exam'
            ? [{ id: 'decider-notices', label: 'Notices' }]
            : []),
          { id: 'decider-order', label: 'Order' },
          { id: 'decider-helper', label: 'Helper' },
          { id: 'decider-pdf', label: 'PDF' },
          ...(hasCloudRecord ||
          hasValidConsent ||
          Boolean(session.beforeExamCode || session.afterExamCode)
            ? [{ id: 'decider-privacy', label: 'Privacy' }]
            : []),
        ]
      : [];

  const scrollToResultSection = (targetId: string) => {
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const primaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'decider-flow',
      label: 'College Decider',
      items: [
        {
          id: 'choose-mode',
          label: 'Choose Mode',
          shortLabel: 'Mode',
          icon: LayoutGrid,
          disabled: !isEligible,
          active:
            isEligible &&
            !pdfPreviewOpen &&
            (stage === 'mode_picker' ||
              stage === 'confirm_session' ||
              stage === 'privacy_gate'),
          onClick: () => {
            setPdfPreviewOpen(false);
            setStage('mode_picker');
          },
        },
        {
          id: 'mode-before-exam',
          label: 'Before Exam',
          shortLabel: 'Before',
          icon: BookOpen,
          disabled: !isEligible || resolvedSettings.disableBeforeExam,
          active: isEligible && !pdfPreviewOpen && stage === 'mode_a_quiz',
          hint: resolvedSettings.disableBeforeExam ? 'Closed by Admin' : undefined,
          statusText: resolvedSettings.disableBeforeExam ? 'Closed' : undefined,
          statusTone: resolvedSettings.disableBeforeExam ? 'warning' : undefined,
          badgeCount: isEligible ? unreadByMode.before_exam.length : 0,
          onClick: () => {
            if (stage === 'mode_a_quiz' && !pdfPreviewOpen) return;
            setPdfPreviewOpen(false);
            handleStartChosenMode('before_exam');
          },
        },
        {
          id: 'mode-after-exam',
          label: 'After Exam',
          shortLabel: 'After',
          icon: GraduationCap,
          disabled: !isEligible,
          active: isEligible && !pdfPreviewOpen && stage === 'mode_b_quiz',
          badgeCount: isEligible ? unreadByMode.after_exam.length : 0,
          onClick: () => {
            if (stage === 'mode_b_quiz' && !pdfPreviewOpen) return;
            setPdfPreviewOpen(false);
            handleStartChosenMode('after_exam');
          },
        },
      ],
    },
    {
      id: 'decider-output',
      label: 'Your Plan',
      items: [
        {
          id: 'review-results',
          label: 'Review & Results',
          shortLabel: 'Results',
          icon: ListOrdered,
          disabled: !canOpenResults,
          active: isEligible && !pdfPreviewOpen && stage === 'results',
          hint: !canOpenResults ? 'Complete quiz to unlock' : undefined,
          onClick: () => {
            if (!canOpenResults) return;
            setPdfPreviewOpen(false);
            setStage('results');
          },
          children: resultsJumpLinks.map((lnk) => ({
            id: `jump-${lnk.id}`,
            label: lnk.label,
            onClick: () => scrollToResultSection(lnk.id),
          })),
        },
        {
          id: 'request-status',
          label: 'Request Status',
          shortLabel: 'Status',
          icon: Clock,
          disabled: !canOpenRequestStatus,
          active: isEligible && !pdfPreviewOpen && stage === 'approval_submit',
          hint: !canOpenRequestStatus ? 'Submit a request first' : undefined,
          statusText: canOpenRequestStatus ? activeReqStatusText : undefined,
          statusTone: canOpenRequestStatus ? activeReqStatusTone : undefined,
          onClick: () => {
            if (!canOpenRequestStatus) return;
            setPdfPreviewOpen(false);
            setStage('approval_submit');
          },
        },
        {
          id: 'pdf-preview',
          label: 'PDF Preview',
          shortLabel: 'PDF',
          icon: Eye,
          disabled: !canPreviewPdf,
          active: isEligible && pdfPreviewOpen,
          hint: !canPreviewPdf ? 'Open results to preview' : undefined,
          onClick: () => {
            if (pdfPreviewOpen) {
              setPdfPreviewOpen(false);
              return;
            }
            if (!canPreviewPdf) return;
            void handlePreviewPdf();
          },
        },
        ...(hasWebsitePdfAccess
          ? [
              {
                id: 'my-guidance-pdf',
                label: 'My Guidance PDF',
                shortLabel: 'My PDF',
                icon: Sparkles,
                variant: 'obsidian-spark' as const,
                unreadDot: hasUnseenWebsiteAccess,
                active: isEligible && !pdfPreviewOpen && stage === 'my_guidance_pdf',
                onClick: openMyGuidancePdf,
              },
            ]
          : []),
      ],
    },
    {
      id: 'decider-resources',
      label: 'Resources & Guides',
      items: [
        {
          id: 'dox-documents',
          label: 'DOX - Document List',
          shortLabel: 'DOX',
          icon: FileCheck2,
          active: !pdfPreviewOpen && stage === 'dox_documents',
          statusText: accessLoaded ? (isEligible ? 'Unlocked' : 'Locked') : undefined,
          statusTone: isEligible ? 'success' : 'neutral',
          onClick: () => {
            setPdfPreviewOpen(false);
            setStage('dox_documents');
          },
        },
        {
          id: 'alternate-careers',
          label: 'Alternate Careers',
          shortLabel: 'Careers',
          icon: Briefcase,
          active: !pdfPreviewOpen && stage === 'alternate_careers',
          statusText: 'Free',
          statusTone: 'success',
          onClick: () => {
            setPdfPreviewOpen(false);
            setStage('alternate_careers');
          },
        },
      ],
    },
  ];

  const secondaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'decider-explore',
      label: 'Explore Tools',
      items: [
        {
          id: 'go-rank-predictor',
          label: 'Rank Predictor',
          shortLabel: 'Rank',
          icon: Calculator,
          onClick: () => onNavigatePage('rank-predictor'),
        },
        ...(showRoadmapBtn
          ? [
              {
                id: 'go-roadmap',
                label: 'IAT 2027 Roadmap',
                shortLabel: 'Roadmap',
                icon: Compass,
                onClick: () => onNavigatePage('roadmap-generator'),
              },
            ]
          : []),
        {
          id: 'go-home',
          label: 'Back to Home',
          shortLabel: 'Home',
          icon: ArrowLeft,
          onClick: () => onNavigatePage('home'),
        },
        {
          id: 'go-official-portal',
          label: 'Official IISER Portal',
          shortLabel: 'Portal',
          icon: Globe,
          href: OFFICIAL_PORTAL_URL,
        },
      ],
    },
  ];

  const sidebarFooterNote = (
    <p className="text-[11px] leading-snug text-[#475569]">
      Independent student guide · Not affiliated with the IISERs.
    </p>
  );

  const nonAffiliationInline = (
    <div className="decider-no-print flex flex-wrap items-center justify-between gap-2.5 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center -space-x-2" aria-label="IISER Official Websites">
          {IISER_INSTITUTES.map((inst, idx) => (
            <DeciderIiserLogoChip
              key={inst.id}
              institute={inst}
              zIndex={IISER_INSTITUTES.length - idx}
            />
          ))}
        </div>
        <span className="text-[12px] font-medium text-[#475569] leading-snug">
          7 IISERs · Official links
        </span>
      </div>
      <p className="text-[12px] font-medium text-[#475569] leading-snug">
        Independent student guide · Not affiliated with the IISERs.
      </p>
    </div>
  );

  const desktopTopAction = isEligible ? (
    pdfPreviewOpen ? (
      <button
        type="button"
        onClick={() => setPdfPreviewOpen(false)}
        className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-full bg-[#0F171E] hover:bg-zinc-800 text-[13px] font-semibold text-white cursor-pointer whitespace-nowrap"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Results</span>
      </button>
    ) : stage !== 'mode_picker' ? (
      <button
        type="button"
        onClick={() => setStage('mode_picker')}
        className="px-3.5 min-h-[40px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[13px] font-semibold text-[#0F171E] cursor-pointer whitespace-nowrap"
      >
        {isQuizStage ? 'Change Mode' : 'Switch Mode'}
      </button>
    ) : undefined
  ) : undefined;

  const mobileTabsNode =
    isEligible && !pdfPreviewOpen ? (
      isQuizStage ? (
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="text-[13px] font-semibold text-[#334155] min-w-0 truncate">
            {stage === 'mode_a_quiz'
              ? `Before Exam · Q${modeAStep + 1}/${TOTAL_MODE_A_STEPS}`
              : stage === 'mode_b_quiz'
                ? `After Exam · Q${modeBStep + 1}/${TOTAL_MODE_B_STEPS}`
                : stage === 'privacy_gate'
                  ? 'Privacy & Consent'
                  : 'Start Session'}
          </span>
          <button
            type="button"
            onClick={() => setStage('mode_picker')}
            className="inline-flex items-center justify-center px-3.5 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] text-[13px] font-semibold text-[#0F171E] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Change Mode
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          <div
            role="tablist"
            aria-label="College Decider sections"
            className="grid grid-cols-3 gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={stage === 'mode_picker'}
              onClick={() => setStage('mode_picker')}
              className={`min-h-[44px] px-1.5 sm:px-2 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                stage === 'mode_picker'
                  ? 'bg-[#0F171E] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#334155]'
              }`}
            >
              Modes
            </button>
            <button
              type="button"
              role="tab"
              disabled={!canOpenResults}
              aria-selected={stage === 'results'}
              onClick={() => {
                if (!canOpenResults) return;
                setStage('results');
              }}
              className={`min-h-[44px] px-1.5 sm:px-2 rounded-xl text-[13px] font-semibold transition-colors ${
                !canOpenResults
                  ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                  : stage === 'results'
                    ? 'bg-[#0F171E] text-white cursor-pointer'
                    : 'bg-white border border-[#E2E8F0] text-[#334155] cursor-pointer'
              }`}
            >
              Results
            </button>
            <button
              type="button"
              role="tab"
              disabled={!canOpenRequestStatus}
              aria-selected={stage === 'approval_submit'}
              onClick={() => {
                if (!canOpenRequestStatus) return;
                setStage('approval_submit');
              }}
              className={`min-h-[44px] px-1.5 sm:px-2 rounded-xl text-[13px] font-semibold transition-colors inline-flex items-center justify-center gap-1 sm:gap-1.5 ${
                !canOpenRequestStatus
                  ? 'bg-[#F1F5F9] border border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                  : stage === 'approval_submit'
                    ? 'bg-[#0F171E] text-white cursor-pointer'
                    : 'bg-white border border-[#E2E8F0] text-[#334155] cursor-pointer'
              }`}
            >
              <span>Status</span>
              {unreadDeciderAlerts.length > 0 && canOpenRequestStatus && (
                <span
                  className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[11px] font-bold ${
                    stage === 'approval_submit'
                      ? 'bg-white text-[#0F171E]'
                      : 'bg-[#0F171E] text-white'
                  }`}
                >
                  {unreadDeciderAlerts.length}
                </span>
              )}
            </button>
          </div>
          {hasWebsitePdfAccess && (
            <button
              type="button"
              onClick={openMyGuidancePdf}
              className={`w-full min-h-[44px] px-3 rounded-xl text-[13px] font-bold text-white inline-flex items-center justify-center gap-2 cursor-pointer ${
                stage === 'my_guidance_pdf' ? 'nav-obsidian-spark-active' : 'nav-obsidian-spark'
              }`}
            >
              <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>My Guidance PDF</span>
              {hasUnseenWebsiteAccess && (
                <span
                  aria-label="Unread update"
                  className="nav-spark-dot w-2.5 h-2.5 rounded-full bg-red-500 border border-white/80 shrink-0"
                />
              )}
            </button>
          )}
        </div>
      )
    ) : isEligible && pdfPreviewOpen ? (
      <div className="flex items-center justify-between gap-2 pb-1">
        <span className="text-[13px] font-semibold text-[#334155] min-w-0 truncate">PDF Report Preview</span>
        <button
          type="button"
          onClick={() => setPdfPreviewOpen(false)}
          className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full bg-[#0F171E] text-white text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Results</span>
        </button>
      </div>
    ) : undefined;

  const activeBreadcrumbLabel = pdfPreviewOpen
    ? 'PDF Preview'
    : stage === 'mode_a_quiz'
      ? 'Before Exam'
      : stage === 'mode_b_quiz'
        ? 'After Exam'
        : stage === 'results'
          ? 'Review & Results'
          : stage === 'approval_submit'
            ? 'Request Status'
            : stage === 'my_guidance_pdf'
              ? 'My Guidance PDF'
              : stage === 'dox_documents'
                ? 'DOX Document List'
                : stage === 'alternate_careers'
                  ? 'Alternate Careers'
                  : stage === 'privacy_gate'
                    ? 'Privacy & Consent'
                    : stage === 'confirm_session'
                      ? 'Start Session'
                      : 'Choose Mode';

  // --- Verifying Access UI ---
  if (checkingAccess) {
    return (
      <LightWorkspaceShell
        pageTitle="College Decider"
        breadcrumbs={['IATX Edge', 'College Decider']}
        primaryGroups={primaryGroups}
        secondaryGroups={secondaryGroups}
        sidebarSubtitle="IISER Preference Tool"
        sidebarFooter={sidebarFooterNote}
        drawerFooter={sidebarFooterNote}
        contentMaxWidthClass="max-w-[960px]"
        workspaceTheme="rank-predictor-aurora-silk"
      >
        <div className="space-y-4">
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-10 text-center text-[15px] text-[#475569] shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            Checking your subscriber access...
          </section>
          {nonAffiliationInline}
        </div>
      </LightWorkspaceShell>
    );
  }

  // --- Free Inherent Feature Available Without Subscription ---
  if (!isEligible && stage === 'alternate_careers') {
    return (
      <LightWorkspaceShell
        pageTitle="College Decider"
        breadcrumbs={['IATX Edge', 'College Decider', 'Alternate Careers']}
        primaryGroups={primaryGroups}
        secondaryGroups={secondaryGroups}
        sidebarSubtitle="IISER Preference Tool"
        sidebarFooter={sidebarFooterNote}
        drawerFooter={sidebarFooterNote}
        contentMaxWidthClass="max-w-[960px]"
        workspaceTheme="rank-predictor-aurora-silk"
      >
        <div className="space-y-4">
          <section className="bg-white md:bg-white/85 md:backdrop-blur-md rounded-2xl border border-[#E2E8F0] md:border-[#0F171E]/[0.08] p-4 sm:p-6 lg:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <AlternateCareerGuidancePanel />
          </section>
          {nonAffiliationInline}
        </div>
      </LightWorkspaceShell>
    );
  }

  // --- Strict Access Check Gate UI on Standalone Page ---
  if (!isEligible) {
    const isDoxLocked = stage === 'dox_documents';
    const lockedBannerUrl = publicAsset(
      'assets/aistudio/Cheerful_Cartoon_Lock_Sticker__1__0e035947.png'
    );

    return (
      <LightWorkspaceShell
        pageTitle="College Decider"
        breadcrumbs={[
          'IATX Edge',
          'College Decider',
          isDoxLocked ? 'DOX Document List' : 'Subscriber Access',
        ]}
        primaryGroups={primaryGroups}
        secondaryGroups={secondaryGroups}
        sidebarSubtitle="IISER Preference Tool"
        sidebarFooter={sidebarFooterNote}
        drawerFooter={sidebarFooterNote}
        contentMaxWidthClass="max-w-[960px]"
        workspaceTheme="rank-predictor-aurora-silk"
      >
        <div className="space-y-4">
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
              {/* Left: Locked Feature Copy & Actions */}
              <div className="md:col-span-7 space-y-4 order-2 md:order-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-[12px] font-bold uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Subscriber Only</span>
                </div>

                <h1 className="font-display text-[24px] sm:text-3xl font-bold text-[#0F171E] leading-tight [text-wrap:balance]">
                  {isDoxLocked
                    ? 'DOX - Document List is subscriber only'
                    : 'This feature is subscriber only'}
                </h1>

                <p className="text-[14px] sm:text-[15px] text-[#334155] leading-relaxed max-w-xl">
                  {!user
                    ? isDoxLocked
                      ? 'Sign in with your subscriber account to open the full DOX - Document List for IISER, or subscribe to unlock it alongside College Decider.'
                      : 'Sign in with your subscriber account to open College Decider & After-Exam Counselling, or subscribe to unlock instant personalized preference orders.'
                    : !user.emailVerified
                      ? 'Please verify your email address first, or check your verification status on your Account page.'
                      : accountStatus === 'suspended'
                        ? 'Your account status is currently suspended.'
                        : isDoxLocked
                          ? 'DOX - Document List for IISER is unlocked only for active NSICGP Season 2 subscribers promoted by the admin.'
                          : 'College Decider & After-Exam Counselling is unlocked only for active NSICGP Season 2 subscribers promoted by the admin.'}
                </p>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setEnrollModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[14px] font-bold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer transition-all"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Subscribe / Enroll Now</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  {!user && (
                    <button
                      type="button"
                      onClick={() =>
                        openAuthModal('login', 'Sign in to check your subscriber access for College Decider.')
                      }
                      className="inline-flex items-center justify-center px-6 min-h-[48px] rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F171E] text-[14px] font-semibold cursor-pointer transition-colors"
                    >
                      Sign In
                    </button>
                  )}
                  {user && (
                    <button
                      type="button"
                      onClick={() => onNavigatePage('my-account')}
                      className="inline-flex items-center justify-center px-6 min-h-[48px] rounded-full bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F171E] text-[14px] font-semibold cursor-pointer transition-colors"
                    >
                      Open My Account
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Locked Banner Sticker */}
              <div className="md:col-span-5 flex items-center justify-center order-1 md:order-2">
                {!lockedStickerError ? (
                  <img
                    src={lockedBannerUrl}
                    alt="Locked College Decider — Subscriber Only"
                    referrerPolicy="no-referrer"
                    onError={() => setLockedStickerError(true)}
                    className="w-full max-w-[180px] sm:max-w-[240px] h-auto object-contain"
                  />
                ) : (
                  <div className="w-36 h-36 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E]">
                    <Lock className="w-12 h-12" aria-hidden="true" />
                  </div>
                )}
              </div>
            </div>
          </section>

          {nonAffiliationInline}
        </div>

        {/* Borrowed NSICGP Enroll Now Popup (displays unlocked green padlock banner + College Decider tag + Rank Predictor box) */}
        <PeakEnrollModal
          isOpen={enrollModalOpen}
          onClose={() => setEnrollModalOpen(false)}
          onNavigatePage={onNavigatePage}
          config={peakConfig}
          resolvedPrice={priceLabel}
        />
      </LightWorkspaceShell>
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
        case 12: {
          const picks = mA.explicitPicks ?? [];
          if (picks.length === 0) return explicitPicksNoneSelected;
          if (getExplicitPickContradictions(mA).length > 0) return false;
          if (mA.explicitPickConditionAccepted !== true) return false;
          const allRated = picks.every((id) => getExplicitPickRating(mA, id) !== null);
          if (!allRated) return false;
          if (mA.explicitPickCriteriaAcknowledged !== true) return false;
          const firstPickId = picks[0];
          const firstProg = DECIDER_PROGRAMS.find((p) => p.id === firstPickId);
          const firstEligible = Boolean(
            firstProg && (mA.hasClass12Maths !== 'no' || !firstProg.mathsRequired)
          );
          const firstRating = getExplicitPickRating(mA, firstPickId);
          const needsSubPopup =
            firstEligible &&
            firstRating !== null &&
            firstRating >= 4 &&
            !isHighReputationProgram(firstPickId);
          if (needsSubPopup) {
            return (
              mA.explicitPickSubWarningAck === true &&
              (mA.explicitPickPlacementChoice === 'exact_first' ||
                mA.explicitPickPlacementChoice === 'place_at_2')
            );
          }
          return true;
        }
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
      `px-3 sm:px-4 py-2 sm:py-2.5 min-h-[44px] sm:min-h-[42px] rounded-xl text-[13px] sm:text-[15px] font-semibold leading-snug transition-colors cursor-pointer text-left ${
        active
          ? 'bg-[#0F171E] text-white'
          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#E2E5EA] hover:border-zinc-400'
      }`;

    const filteredStates = INDIAN_STATES_AND_UTS.filter((st) =>
      st.name.toLowerCase().includes(stateFilter.trim().toLowerCase())
    );

    const liveCurvePoints = isUnsubmittedLivePreview
      ? predictorConfig.marksRankPoints
      : undefined;

    const parsedExpMarks =
      session.modeA.expectedMarksBeforeExam.trim() !== '' &&
      Number.isFinite(Number(session.modeA.expectedMarksBeforeExam))
        ? Math.max(0, Math.min(240, Number(session.modeA.expectedMarksBeforeExam)))
        : null;
    const expRankPreview =
      parsedExpMarks !== null
        ? calculateApproximateOverallRank(parsedExpMarks, liveCurvePoints)
        : null;

    const liveMarksNum =
      session.modeB.marks.trim() !== '' && Number.isFinite(Number(session.modeB.marks))
        ? Math.max(0, Math.min(240, Number(session.modeB.marks)))
        : null;
    const liveRank =
      liveMarksNum !== null
        ? calculateApproximateOverallRank(liveMarksNum, liveCurvePoints)
        : null;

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
    let q13Action: {
      label: string;
      hint?: string;
      onClick: () => void;
    } | null = null;
    let q13HintOverride: string | null = null;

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
                      className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3 py-2 sm:px-2.5 sm:py-1.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2"
                    >
                      <span className="text-xs font-semibold text-[#0F171E] min-w-0 truncate">
                        {label}
                      </span>
                      <div className="grid grid-cols-5 sm:flex sm:items-center gap-1.5 sm:gap-1 w-full sm:w-auto sm:shrink-0">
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
                            className={`h-10 sm:w-6 sm:h-7 rounded-md text-xs font-bold cursor-pointer transition-colors ${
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
        questionTitle = 'B.Tech inclusion: Do you want to stay open to IISER Bhopal B.Tech, or move B.Tech to the end?';
        body = (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
              {(
                [
                  { id: 'bs_ms', label: 'Deprioritize B.Tech (move B.Tech to end)' },
                  { id: 'all', label: 'Stay open to B.Tech programmes' },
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
              This only moves the three IISER Bhopal B.Tech programmes to the bottom. BS Economics and Kolkata CDS are set separately in Questions J and K.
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
              className="w-full sm:max-w-sm min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 text-[16px] font-medium text-[#0F171E] focus:outline-none focus:border-[#0F171E] scroll-mb-24"
            />
            <div className="flex flex-wrap gap-2 max-h-[160px] sm:max-h-[220px] overflow-y-auto overscroll-contain pr-1">
              {filteredStates.map((st) => (
                <button
                  key={st.name}
                  type="button"
                  onClick={() => handleModeAUpdate('homeState', st.name)}
                  className={`px-3.5 py-2 min-h-[44px] rounded-xl text-[14px] font-semibold cursor-pointer transition-colors ${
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
        questionTitle =
          'L. Any college you definitely want first? (Pick up to 3, or No specific preference)';
        const pickedIds = session.modeA.explicitPicks ?? [];
        const contradictions = getExplicitPickContradictions(session.modeA);
        const conditionAccepted = session.modeA.explicitPickConditionAccepted === true;
        const criteriaAcknowledged = session.modeA.explicitPickCriteriaAcknowledged === true;
        const warningConfirmed = conditionAccepted && criteriaAcknowledged;
        const allPickedRated =
          pickedIds.length > 0 &&
          pickedIds.every((id) => getExplicitPickRating(session.modeA, id) !== null);
        const needsLegacyReconfirm =
          pickedIds.length > 0 && session.modeA.explicitPickConditionAccepted === undefined;
        const firstPickId = pickedIds[0];
        const firstPickProg =
          typeof firstPickId === 'number'
            ? DECIDER_PROGRAMS.find((p) => p.id === firstPickId)
            : undefined;
        const firstPickEligible = Boolean(
          firstPickProg &&
            (session.modeA.hasClass12Maths !== 'no' || !firstPickProg.mathsRequired)
        );
        const firstPickRating =
          typeof firstPickId === 'number'
            ? getExplicitPickRating(session.modeA, firstPickId)
            : null;
        const needsLowerRepPopup =
          contradictions.length === 0 &&
          typeof firstPickId === 'number' &&
          firstPickEligible &&
          firstPickRating !== null &&
          firstPickRating >= 4 &&
          !isHighReputationProgram(firstPickId);
        const lowerRepPopupComplete =
          session.modeA.explicitPickSubWarningAck === true &&
          (session.modeA.explicitPickPlacementChoice === 'exact_first' ||
            session.modeA.explicitPickPlacementChoice === 'place_at_2');

        const openWarningPopup = () => {
          setWarningPopupChecked(warningConfirmed);
          setWarningPopupOpen(true);
        };

        const clearAllPicksAndDecline = () => {
          setWarningPopupOpen(false);
          setWarningPopupChecked(false);
          setSubPopupOpen(false);
          setMobilePickerExpanded(false);
          setExplicitPicksNoneSelected(true);
          patchModeA({
            explicitPicks: [],
            explicitPickRatings: {},
            explicitPickConditionAccepted: false,
            explicitPickCriteriaAcknowledged: false,
            explicitPickPlacementChoice: '',
            explicitPickSubWarningAck: false,
          });
        };

        const removePick = (removeId: number) => {
          const nextPicks = pickedIds.filter((id) => id !== removeId);
          const nextRatings: Record<number, number> = { ...(session.modeA.explicitPickRatings ?? {}) };
          delete nextRatings[removeId];
          const firstChanged = pickedIds[0] !== nextPicks[0];
          setWarningPopupOpen(false);
          setSubPopupOpen(false);
          if (nextPicks.length === 0) {
            setMobilePickerExpanded(false);
            patchModeA({
              explicitPicks: [],
              explicitPickRatings: {},
              explicitPickConditionAccepted: false,
              explicitPickCriteriaAcknowledged: false,
              explicitPickPlacementChoice: '',
              explicitPickSubWarningAck: false,
            });
          } else {
            patchModeA({
              explicitPicks: nextPicks,
              explicitPickRatings: nextRatings,
              ...(firstChanged
                ? { explicitPickPlacementChoice: '', explicitPickSubWarningAck: false }
                : {}),
            });
          }
        };

        const addPick = (addId: number) => {
          if (pickedIds.length >= MAX_EXPLICIT_PICKS || pickedIds.includes(addId)) return;
          setExplicitPicksNoneSelected(false);
          const nextPicks = [...pickedIds, addId];
          patchModeA({
            explicitPicks: nextPicks,
          });
          // On mobile screens, collapse the 13-college list after picking so ratings sit above the fold.
          setMobilePickerExpanded(false);
        };

        const setPickRating = (programId: number, rating: number) => {
          const nextRatings: Record<number, number> = {
            ...(session.modeA.explicitPickRatings ?? {}),
            [programId]: rating,
          };
          const isFirst = pickedIds[0] === programId;
          const prog = DECIDER_PROGRAMS.find((p) => p.id === programId);
          const isElig = Boolean(
            prog && (session.modeA.hasClass12Maths !== 'no' || !prog.mathsRequired)
          );
          const shouldResetSub =
            isFirst && (rating < 4 || isHighReputationProgram(programId) || !isElig);
          patchModeA({
            explicitPickRatings: nextRatings,
            ...(shouldResetSub
              ? { explicitPickPlacementChoice: '', explicitPickSubWarningAck: false }
              : {}),
          });
          if (
            isFirst &&
            warningConfirmed &&
            contradictions.length === 0 &&
            isElig &&
            rating >= 4 &&
            !isHighReputationProgram(programId)
          ) {
            setSubPopupOpen(true);
          } else if (isFirst && rating < 4) {
            setSubPopupOpen(false);
          }
        };

        const acceptWarningAndCriteria = () => {
          if (!warningPopupChecked) return;
          patchModeA({
            explicitPickConditionAccepted: true,
            explicitPickCriteriaAcknowledged: true,
          });
          setWarningPopupOpen(false);
          if (needsLowerRepPopup && !lowerRepPopupComplete) {
            setSubPopupOpen(true);
          }
        };

        const getContradictionTargetStep = (reason: string): number => {
          if (/Economics/i.test(reason)) return 6;
          if (/strict branch/i.test(reason)) return 5;
          return 4;
        };

        // Wire smart bottom button actions so students never hit a dead-end disabled Next button
        if (pickedIds.length > 0) {
          if (contradictions.length > 0) {
            q13HintOverride =
              'Resolve the conflicting college pick(s) above before confirming and moving on.';
          } else if (!allPickedRated) {
            q13HintOverride =
              'Rate every selected college from 0 to 5 on the right to continue.';
          } else if (!warningConfirmed) {
            q13Action = {
              label: 'Review & Confirm',
              hint: 'Review the warning and tick the criteria box in the pop-up to continue.',
              onClick: openWarningPopup,
            };
          } else if (needsLowerRepPopup && !lowerRepPopupComplete) {
            q13Action = {
              label: 'Choose Placement',
              hint: `Confirm placement for lower-reputation pick #1 (${firstPickProg?.name}) to continue.`,
              onClick: () => setSubPopupOpen(true),
            };
          }
        } else if (!explicitPicksNoneSelected) {
          q13HintOverride =
            'Pick up to 3 colleges or choose "No specific preference" to continue.';
        }

        const showFullPickerOnMobile = pickedIds.length === 0 || mobilePickerExpanded;
        const remainingSlots = MAX_EXPLICIT_PICKS - pickedIds.length;

        body = (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.22fr)_minmax(0,1fr)] gap-5 lg:gap-7 items-stretch">
              {/* LEFT COLUMN: College Picker (zero inner scrollbars; collapses on mobile once picked) */}
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F171E]">
                    1. Choose up to {MAX_EXPLICIT_PICKS} colleges
                  </h3>
                  <span className="text-xs text-zinc-500 tabular-nums">
                    {pickedIds.length > 0
                      ? `${pickedIds.length}/${MAX_EXPLICIT_PICKS} selected`
                      : explicitPicksNoneSelected
                        ? 'No preference selected'
                        : `0/${MAX_EXPLICIT_PICKS} selected`}
                  </span>
                </div>

                {/* Mobile collapsed summary strip after user selects at least 1 college */}
                {pickedIds.length > 0 && !mobilePickerExpanded && (
                  <div className="lg:hidden rounded-xl border border-[#DCE1E7] bg-[#F8FAFC] p-3 space-y-2.5">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-zinc-500">
                        Selected colleges
                      </p>
                      <p className="text-sm font-semibold text-[#0F171E] leading-snug">
                        {pickedIds
                          .map((pid, idx) => {
                            const prog = DECIDER_PROGRAMS.find((p) => p.id === pid);
                            return prog ? `#${idx + 1} ${prog.name}` : null;
                          })
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setMobilePickerExpanded(true)}
                        className="min-h-[44px] flex-1 px-4 py-2 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-xs font-bold text-[#0F171E] cursor-pointer whitespace-nowrap"
                      >
                        {remainingSlots > 0 ? `Add / Edit Colleges (${remainingSlots} left)` : 'Edit Selected Colleges'}
                      </button>
                      <button
                        type="button"
                        onClick={clearAllPicksAndDecline}
                        className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-[#E2E5EA] hover:border-red-400 text-xs font-semibold text-zinc-700 hover:text-red-700 cursor-pointer whitespace-nowrap"
                      >
                        No preference
                      </button>
                    </div>
                  </div>
                )}

                {/* Full 13-programme list: always visible on desktop; collapsible on mobile after picking */}
                <div className={showFullPickerOnMobile ? 'space-y-2.5' : 'hidden lg:block lg:space-y-2.5'}>
                  <button
                    type="button"
                    onClick={clearAllPicksAndDecline}
                    className={`${chipClass(explicitPicksNoneSelected && pickedIds.length === 0)} min-h-[44px] w-full flex items-center justify-between gap-2`}
                  >
                    <span>No specific preference (let my quiz answers decide)</span>
                    {explicitPicksNoneSelected && pickedIds.length === 0 && (
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DECIDER_PROGRAMS.map((prog) => {
                      const pickIdx = pickedIds.indexOf(prog.id);
                      const selected = pickIdx !== -1;
                      const isRedIneligible =
                        session.modeA.hasClass12Maths === 'no' && prog.mathsRequired;
                      const atLimit = !selected && pickedIds.length >= MAX_EXPLICIT_PICKS;
                      return (
                        <button
                          key={prog.id}
                          type="button"
                          disabled={atLimit}
                          onClick={() => {
                            if (selected) removePick(prog.id);
                            else addPick(prog.id);
                          }}
                          className={`${chipClass(selected)} min-h-[44px] flex items-center justify-between gap-2 disabled:opacity-45 disabled:cursor-not-allowed`}
                        >
                          <span className="text-left leading-snug">
                            <span className={isRedIneligible && !selected ? 'text-red-700' : undefined}>
                              {prog.name}
                            </span>
                            {isRedIneligible && (
                              <span
                                className={`block text-[11px] font-medium ${
                                  selected ? 'text-red-200' : 'text-red-600'
                                }`}
                              >
                                Not eligible: needs Class 12 Maths
                              </span>
                            )}
                          </span>
                          {selected && (
                            <span className="px-2 py-0.5 rounded-md bg-white text-[#0F171E] text-[11px] font-bold tabular-nums shrink-0">
                              #{pickIdx + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {pickedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setMobilePickerExpanded(false)}
                      className="lg:hidden w-full min-h-[44px] px-4 py-2 rounded-full bg-[#0F171E] text-white text-xs font-bold cursor-pointer"
                    >
                      Done Choosing ({pickedIds.length} selected)
                    </button>
                  )}
                </div>

                <p className="text-xs text-zinc-500 leading-relaxed pt-0.5">
                  Maths eligibility still keeps Maths-required options at the bottom when Class 12 Maths is No.
                </p>
              </div>

              {/* RIGHT COLUMN: Selected Picks, 0–5 Ratings, Conflict Alerts & Confirmation Status */}
              <div className="space-y-3.5 min-w-0 lg:border-l lg:border-[#ECEEF1] lg:pl-7 flex flex-col">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F171E]">
                    2. Rate &amp; confirm your picks
                  </h3>
                  {pickedIds.length > 0 && (
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {pickedIds.filter((id) => getExplicitPickRating(session.modeA, id) !== null).length}/
                      {pickedIds.length} rated
                    </span>
                  )}
                </div>

                {pickedIds.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-sm text-zinc-600 leading-relaxed flex-1 flex items-center">
                    {explicitPicksNoneSelected ? (
                      <div className="space-y-1.5">
                        <p className="font-semibold text-[#0F171E]">
                          No specific preference selected
                        </p>
                        <p className="text-xs text-zinc-600">
                          Your preference order will be built purely from your quiz answers. Click <strong>Next</strong> to continue, or select up to 3 colleges to prioritize them.
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-zinc-600">
                        Select up to 3 colleges on the left to rate their importance (0–5) and review the placement warning, or choose <strong>No specific preference</strong> to skip prioritizing.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Contradiction Alert */}
                    {contradictions.length > 0 && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-300 bg-red-50 p-3.5 space-y-2.5 text-red-900"
                      >
                        <div className="space-y-0.5">
                          <p className="text-xs sm:text-sm font-bold">
                            Action required: Pick conflicts with an earlier answer
                          </p>
                          <p className="text-xs leading-relaxed text-red-800">
                            Remove the conflicting college or update your earlier answer before confirming.
                          </p>
                        </div>
                        <div className="space-y-2">
                          {contradictions.map((c) => (
                            <div
                              key={c.programId}
                              className="rounded-lg bg-white border border-red-200 p-2.5 space-y-2"
                            >
                              <p className="text-xs font-semibold text-red-900 leading-snug">
                                {c.programName}: <span className="font-normal">{c.reason}</span>
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => removePick(c.programId)}
                                  className="min-h-[40px] px-3 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setStep(getContradictionTargetStep(c.reason))}
                                  className="min-h-[40px] px-3 py-1.5 rounded-full bg-white border border-red-300 hover:border-red-600 text-red-800 text-xs font-semibold cursor-pointer"
                                >
                                  Change {c.earlierStepHint}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Stacked #1–#3 Rating Cards */}
                    <div className="space-y-2.5">
                      {pickedIds.map((pid, idx) => {
                        const prog = DECIDER_PROGRAMS.find((p) => p.id === pid);
                        if (!prog) return null;
                        const rating = getExplicitPickRating(session.modeA, pid);
                        const isInelig =
                          session.modeA.hasClass12Maths === 'no' && prog.mathsRequired;
                        return (
                          <div
                            key={pid}
                            className="rounded-xl bg-[#F8FAFC] border border-[#E2E5EA] p-3 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 space-y-0.5">
                                <p className="text-xs sm:text-sm font-bold text-[#0F171E] leading-snug">
                                  <span className="tabular-nums">#{idx + 1}</span>{' '}
                                  <span className="text-zinc-400 font-normal">·</span>{' '}
                                  <span className={isInelig ? 'text-red-700' : undefined}>
                                    {prog.name}
                                  </span>
                                </p>
                                {isInelig && (
                                  <p className="text-[11px] font-semibold text-red-600">
                                    Not eligible without Class 12 Maths — stays at the bottom.
                                  </p>
                                )}
                                <p className="text-[11px] text-zinc-500 tabular-nums">
                                  {rating === null
                                    ? 'Importance rating required (0–5)'
                                    : rating >= 4
                                      ? `Rated ${rating}/5 · Strongly wanted (moves up)`
                                      : `Rated ${rating}/5 · Does not force-move`}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => removePick(pid)}
                                aria-label={`Remove ${prog.name}`}
                                className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold text-zinc-600 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                              >
                                Remove
                              </button>
                            </div>
                            <div className="grid grid-cols-6 gap-1.5">
                              {[0, 1, 2, 3, 4, 5].map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  onClick={() => setPickRating(pid, score)}
                                  className={`min-h-[44px] sm:min-h-[40px] rounded-lg text-xs sm:text-sm font-bold tabular-nums border transition-colors cursor-pointer ${
                                    rating === score
                                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                                      : 'bg-white text-[#0F171E] border-[#DCE1E7] hover:border-[#1E3A8A]'
                                  }`}
                                >
                                  {score}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Confirmation Status Card (triggers Dialog 1: Warning & Criteria Pop-Up) */}
                    {contradictions.length === 0 && (
                      <div
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          warningConfirmed
                            ? 'border-emerald-200 bg-emerald-50/70'
                            : 'border-[#8B0000]/40 bg-[#FEF2F2]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <p
                              className={`text-xs sm:text-sm font-bold ${
                                warningConfirmed ? 'text-emerald-900' : 'text-[#8B0000]'
                              }`}
                            >
                              {warningConfirmed
                                ? 'Warning & criteria accepted'
                                : needsLegacyReconfirm
                                  ? 'Re-confirmation required'
                                  : 'Warning & criteria confirmation required'}
                            </p>
                            <p className="text-xs leading-relaxed text-zinc-700">
                              {warningConfirmed
                                ? 'You confirmed the priority warning and 4–5 rating criteria.'
                                : needsLegacyReconfirm
                                  ? 'You have saved pick(s) from before this rule was added. Review and confirm them in the pop-up.'
                                  : 'Open the warning pop-up to accept the condition and tick the rating criteria box.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={openWarningPopup}
                            className={`min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-full text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap transition-colors ${
                              warningConfirmed
                                ? 'bg-white border border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                                : 'bg-[#0F171E] hover:bg-zinc-800 text-white flex-1'
                            }`}
                          >
                            {warningConfirmed ? 'Review Warning' : 'Review Warning & Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={clearAllPicksAndDecline}
                            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-full bg-white border border-zinc-300 hover:border-red-400 text-xs font-semibold text-zinc-700 hover:text-red-700 cursor-pointer whitespace-nowrap"
                          >
                            Decline &amp; Clear
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Lower-Reputation #1 Placement Status Card (triggers Dialog 2) */}
                    {warningConfirmed && needsLowerRepPopup && (
                      <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5 text-xs text-amber-950">
                        <p className="leading-snug">
                          {lowerRepPopupComplete ? (
                            <>
                              <strong>Placement confirmed for #1 {firstPickProg?.name}:</strong>{' '}
                              {session.modeA.explicitPickPlacementChoice === 'exact_first'
                                ? 'Place exactly #1'
                                : 'Place at #2, never #1'}
                            </>
                          ) : (
                            <>
                              <strong>Action required:</strong> Confirm where lower-reputation pick #1 (
                              {firstPickProg?.name}) should be placed.
                            </>
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSubPopupOpen(true)}
                          className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-full bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          {lowerRepPopupComplete ? 'Change Choice' : 'Choose Placement'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* DIALOG 1: Combined Warning Accept/Decline & Rating Criteria Tick Box Pop-Up */}
            {warningPopupOpen && pickedIds.length > 0 && contradictions.length === 0 && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Confirm warning and rating criteria for definitely wanted colleges"
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
              >
                <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border-t-2 sm:border-2 border-[#8B0000] shadow-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#8B0000]">
                        Important warning · Definitely wanted college
                      </p>
                      <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F171E] leading-snug">
                        Confirm priority placement before continuing
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setWarningPopupOpen(false)}
                      aria-label="Close warning dialog"
                      className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-zinc-700 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {needsLegacyReconfirm && (
                    <p className="text-xs font-semibold text-red-900 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      You have saved college pick(s) from before this rule was added. Please review and confirm them again to continue.
                    </p>
                  )}

                  <p className="text-xs sm:text-sm font-medium text-[#8B0000] leading-relaxed bg-[#FEF2F2] border border-red-200 rounded-xl p-3.5">
                    If you select any college that you definitely want, there is a high chance that it will be placed very high at the top of your preference order. If you freeze it, you give up upgrades to every college listed above it. Would that be OK to you?
                  </p>

                  <div className="rounded-xl bg-[#F8FAFC] border border-[#DCE1E7] p-3.5 space-y-3 text-xs text-zinc-700">
                    <div className="space-y-1.5 leading-relaxed">
                      <p className="font-bold text-[#0F171E]">
                        Placement criteria (0 to 5 importance rating)
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>
                          A rating of <strong>4 or 5 out of 5</strong> counts as strongly wanting that college and moves it up.
                        </li>
                        <li>
                          Ratings <strong>0 to 3</strong> do not force-move it.
                        </li>
                        <li>
                          Picks #2 and #3 move only if rated 4 or 5, placed directly after pick #1 (never above it) — or starting at #2 if pick #1 does not move or is Maths-ineligible.
                        </li>
                      </ul>
                    </div>

                    <label className="flex items-start gap-2.5 cursor-pointer font-semibold text-[#0F171E] bg-white border border-[#CBD5E1] rounded-lg p-3 min-h-[44px]">
                      <input
                        type="checkbox"
                        checked={warningPopupChecked}
                        onChange={(e) => setWarningPopupChecked(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#1E3A8A] shrink-0"
                      />
                      <span className="leading-snug">
                        I understand this warning and rating criteria (4–5 moves strongly; 0–3 does not).
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={clearAllPicksAndDecline}
                      className="min-h-[44px] px-4 py-2.5 rounded-full bg-white border border-[#8B0000] hover:bg-red-50 text-[#8B0000] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      Decline &amp; Clear Picks
                    </button>
                    <button
                      type="button"
                      disabled={!warningPopupChecked}
                      onClick={acceptWarningAndCriteria}
                      className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      Accept &amp; Continue
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* DIALOG 2: Lower-Reputation #1 Pick Placement Confirmation Pop-Up */}
            {subPopupOpen && warningConfirmed && needsLowerRepPopup && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Confirm placement for lower-reputation first pick"
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
              >
                <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border-t-2 sm:border-2 border-[#8B0000] shadow-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-[#8B0000]">
                        Placement confirmation required
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0F171E] leading-snug">
                        {firstPickProg?.name} is rated {firstPickRating}/5
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSubPopupOpen(false)}
                      aria-label="Close placement dialog"
                      className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] flex items-center justify-center rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-zinc-700 cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                    This college is outside the high-reputation core (Pune, Kolkata BS-MS, Mohali, Bhopal BS-MS). Putting it higher can place it ahead of higher-reputation IISERs. If you freeze this college, you give up upgrades to every college listed above it.
                  </p>

                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#0F171E]">
                      Where should we place {firstPickProg?.name}?
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        patchModeA({ explicitPickPlacementChoice: 'exact_first' })
                      }
                      className={`w-full min-h-[44px] text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer ${
                        session.modeA.explicitPickPlacementChoice === 'exact_first'
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-[#F4F5F7] text-[#0F171E] border-[#DCE1E7] hover:border-[#1E3A8A]'
                      }`}
                    >
                      Place exactly #1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        patchModeA({ explicitPickPlacementChoice: 'place_at_2' })
                      }
                      className={`w-full min-h-[44px] text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer ${
                        session.modeA.explicitPickPlacementChoice === 'place_at_2'
                          ? 'bg-[#1E3A8A] text-white border-[#1E3A8A]'
                          : 'bg-[#F4F5F7] text-[#0F171E] border-[#DCE1E7] hover:border-[#1E3A8A]'
                      }`}
                    >
                      Place at #2, never #1
                    </button>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer text-xs font-semibold text-[#8B0000] bg-red-50 border border-red-200 rounded-lg p-3 min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={session.modeA.explicitPickSubWarningAck === true}
                      onChange={(e) =>
                        patchModeA({ explicitPickSubWarningAck: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 accent-[#8B0000] shrink-0"
                    />
                    <span className="leading-snug">
                      I understand this warning and explicitly confirm my placement choice for{' '}
                      {firstPickProg?.name}.
                    </span>
                  </label>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSubPopupOpen(false)}
                      className="min-h-[44px] px-4 py-2 rounded-full bg-white border border-zinc-300 text-xs sm:text-sm font-semibold text-zinc-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!lowerRepPopupComplete}
                      onClick={() => setSubPopupOpen(false)}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-[#0F171E] hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      Confirm Placement
                    </button>
                  </div>
                </div>
              </div>
            )}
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
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-semibold text-[#0F171E] scroll-mb-24"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-[#334155]">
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
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-bold text-[#0F171E] tabular-nums scroll-mb-24"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-[#334155]">
                  Overall CRL Rank (if out)
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={session.modeB.crlRank}
                  onChange={(e) => handleModeBUpdate('crlRank', e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-semibold text-[#0F171E] tabular-nums scroll-mb-24"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-2.5 items-end">
              <div className="space-y-1">
                <span className="block text-[13px] font-semibold text-[#334155]">
                  Category <span className="text-red-600">*</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {(['General', 'OBC-NCL', 'SC', 'ST', 'EWS', 'PwD', 'KM'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleModeBUpdate('category', cat)}
                      className={`px-3.5 py-2 min-h-[44px] rounded-xl text-[13px] font-semibold cursor-pointer ${
                        session.modeB.category === cat
                          ? 'bg-[#0F171E] text-white'
                          : 'bg-[#F4F5F7] text-[#0F171E] border border-[#CBD5E1]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-[#334155]">
                  Category Rank (if out)
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={session.modeB.categoryRank}
                  onChange={(e) => handleModeBUpdate('categoryRank', e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-semibold text-[#0F171E] tabular-nums scroll-mb-24"
                />
              </div>
            </div>

            {liveRank && (
              <div className="rounded-xl bg-[#F4F5F7] border border-[#E2E5EA] px-3.5 py-2.5 text-[13px] text-[#0F171E]">
                Website CRL estimate from {liveMarksNum}/240:{' '}
                <strong className="font-bold">{liveRank.estimateText}</strong>
                <span className="text-[12px] text-[#475569] ml-1.5">
                  (Downloadable PDF prints your exact marks scored only, not expected rank.)
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-[#334155]">
                  Student Name (printed big on PDF report) <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={session.modeB.studentName}
                  onChange={(e) => handleModeBUpdate('studentName', e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-semibold text-[#0F171E] scroll-mb-24"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[13px] font-semibold text-[#334155]">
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
                  className="w-full min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 text-[16px] font-bold text-[#0F171E] tabular-nums scroll-mb-24"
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
                  className="w-full min-h-[72px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3.5 py-2.5 text-[16px] text-[#0F171E] focus:outline-none focus:border-[#0F171E] scroll-mb-24"
                />
              </div>
            )}
          </div>
        );
        break;
    }

    const isCurrentQ13 = q === 12;

    return (
      <div className="flex flex-col gap-4 sm:gap-5">
        <div className="shrink-0 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] sm:text-[13px] font-semibold text-[#475569]">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span>
                  {isAfterExam ? 'After Exam' : 'Before Exam'} · Question {q + 1} of {totalSteps}
                </span>
                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-[11px] font-bold text-red-700 shrink-0">
                  <span aria-hidden="true">*</span>
                  <span>Required</span>
                </span>
              </div>
              <span className="tabular-nums shrink-0 font-bold text-[#0F171E]">{progressPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <h2 className="font-display text-[19px] sm:text-[23px] font-bold text-[#0F171E] leading-snug">
            {questionTitle} <span className="text-red-600" aria-hidden="true">*</span>
          </h2>
        </div>

        <div ref={quizBodyRef} className={isCurrentQ13 ? 'w-full' : 'w-full pb-2'}>
          {body}
        </div>

        <div
          className={`${
            isShortKeyboardOpen
              ? 'static pt-3 border-t border-[#E2E8F0]'
              : 'sticky bottom-0 z-20 -mx-4 sm:-mx-6 px-4 sm:px-6 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-white/95 backdrop-blur border-t border-[#E2E8F0]'
          } flex flex-col gap-2`}
        >
          {!isStepAnswered && (
            <p className="text-[12.5px] font-medium text-red-700 leading-snug">
              {q13Action?.hint ||
                q13HintOverride ||
                'This question is required — please select or fill an answer above to proceed.'}
            </p>
          )}

          <div className="flex items-center justify-between gap-2.5 w-full">
            <button
              type="button"
              onClick={() => {
                setWarningPopupOpen(false);
                setSubPopupOpen(false);
                if (q === 0) setStage('mode_picker');
                else setStep((s) => Math.max(0, s - 1));
              }}
              className="flex-1 sm:flex-none px-3.5 sm:px-5 py-2.5 min-h-[46px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer text-center"
            >
              Back
            </button>

            {q13Action ? (
              <button
                type="button"
                onClick={q13Action.onClick}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 min-h-[46px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[14px] font-semibold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer transition-all"
              >
                <span>{q13Action.label}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!isStepAnswered}
                onClick={() => {
                  setWarningPopupOpen(false);
                  setSubPopupOpen(false);
                  goNext();
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 min-h-[46px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] disabled:bg-[#CBD5E1] disabled:md:bg-[#E2E8F0] disabled:text-[#475569] disabled:md:text-[#475569] disabled:md:ring-0 disabled:md:shadow-none disabled:cursor-not-allowed text-white text-[14px] font-semibold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer transition-all"
              >
                <span>
                  {isLast ? (isAfterExam ? 'See Counselling Plan' : 'See Predicted Order') : 'Next'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <LightWorkspaceShell
      pageTitle="College Decider"
      breadcrumbs={['IATX Edge', 'College Decider', activeBreadcrumbLabel]}
      primaryGroups={primaryGroups}
      secondaryGroups={secondaryGroups}
      mobileTabs={mobileTabsNode}
      desktopTopAction={desktopTopAction}
      autoCollapse={isQuizStage}
      compactPadding={isQuizStage}
      sidebarSubtitle="IISER Preference Tool"
      sidebarFooter={sidebarFooterNote}
      drawerFooter={sidebarFooterNote}
      contentMaxWidthClass={isQuestion13 ? 'max-w-[1180px]' : 'max-w-[960px]'}
      workspaceTheme="rank-predictor-aurora-silk"
    >
      <div
        className={`space-y-4 ${
          isQuizStage ? 'sm:space-y-3' : 'sm:space-y-5'
        } print:space-y-0`}
      >
        {/* Standalone Compact Header (hidden on quiz, PDF preview, and self-headed guide panels) */}
        {!isQuizStage &&
          !pdfPreviewOpen &&
          stage !== 'dox_documents' &&
          stage !== 'alternate_careers' && (
          <header className="decider-no-print space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[12px] font-bold">
                Subscriber Access Active
              </span>
            </div>
            <h1 className="hidden md:block font-display text-[28px] lg:text-[32px] font-bold tracking-[-0.025em] text-[#0F171E] leading-tight">
              College Decider &amp; Counselling
            </h1>
            <p className="text-[14px] text-[#475569] max-w-2xl leading-relaxed">
              Predict your 1–13 IISER preference order purely from your academic interests and exam marks, with official guidance and a downloadable PDF report.
            </p>
          </header>
        )}

        {/* Main Workspace Card (natural vertical scroll on all stages; clean borderless print output) */}
        <section
          ref={quizCardRef}
          className={`bg-white md:bg-white/82 md:backdrop-blur-md border border-[#E2E8F0] md:border-[#0F171E]/[0.08] shadow-[0_1px_3px_rgba(15,23,42,0.04)] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_14px_34px_-24px_rgba(15,23,42,0.12)] rounded-2xl ${
            isQuestion13
              ? 'p-4 sm:p-6'
              : isQuizStage
                ? 'p-4 sm:p-6'
                : 'p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6'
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
              {!isQuizStage && uid && unreadDeciderAlerts.length > 0 && (
                <div className="decider-no-print space-y-2.5">
                  {unreadDeciderAlerts.map((alert) => {
                    const isPositive =
                      alert.kind === 'counselling_sent' || alert.kind === 'resubmit_applied';
                    const isNegative =
                      alert.kind === 'resubmit_declined' || alert.kind === 'resubmit_revoked';
                    return (
                      <div
                        key={alert.id}
                        role="status"
                        className={`rounded-2xl border px-3 sm:px-4 py-2.5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 ${
                          isPositive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : isNegative
                              ? 'bg-red-50 border-red-200 text-red-950'
                              : 'bg-sky-50 border-sky-200 text-sky-950'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {isNegative ? (
                            <AlertCircle
                              className="w-5 h-5 shrink-0 mt-0.5 text-red-600"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              className={`w-5 h-5 shrink-0 mt-0.5 ${
                                isPositive ? 'text-emerald-600' : 'text-sky-600'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-sm font-bold leading-snug">{alert.title}</p>
                            <p className="text-xs leading-relaxed opacity-90">{alert.message}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto shrink-0 sm:self-center">
                          {alert.mode && stage !== 'approval_submit' && (
                            <button
                              type="button"
                              onClick={() => {
                                markEventIdsSeen(uid, [alert.id]);
                                setSession((prev) => ({ ...prev, mode: alert.mode! }));
                                setStage('approval_submit');
                              }}
                              className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-full text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap ${
                                isPositive
                                  ? 'bg-emerald-700 hover:bg-emerald-800'
                                  : isNegative
                                    ? 'bg-red-700 hover:bg-red-800'
                                    : 'bg-sky-700 hover:bg-sky-800'
                              }`}
                            >
                              View Status
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => markEventIdsSeen(uid, [alert.id])}
                            className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-full bg-white border border-black/10 hover:bg-black/5 text-xs font-semibold text-[#0F171E] cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Got it</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* STAGE 1: MODE PICKER */}
              {stage === 'mode_picker' && (
                <div className="space-y-4 sm:space-y-6">
                  <div className="space-y-1.5">
                    <h2 className="font-display text-[20px] sm:text-[24px] font-bold text-[#0F171E] leading-snug">
                      Choose where you are right now
                    </h2>
                    <p className="text-[14px] text-[#475569] leading-relaxed">
                      We predict all 13 IISER options purely from your answers — no college picks required. Marks only add separate chance labels.
                    </p>
                    <p className="text-[12.5px] text-[#64748B] leading-snug">
                      {MANDATORY_CONSENT_NOTICE}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    {(['before_exam', 'after_exam'] as const).map((cardMode) => {
                      const isBefore = cardMode === 'before_exam';
                      const isDisabled = isBefore && resolvedSettings.disableBeforeExam;
                      const req = approvalRequests[cardMode] ?? null;
                      const modeUnreadCount = unreadByMode[cardMode].length;
                      const rs = req?.resubmitState ?? 'none';
                      const ro = req?.resubmitOutcome ?? 'none';
                      const hasStaged = Boolean(req?.pendingResubmitData);

                      const cardBanner = (() => {
                        if (!req) return null;
                        if (rs === 'allowed') {
                          return {
                            cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
                            text: 'Admin allowed your resubmit — open to update & submit.',
                          };
                        }
                        if (rs === 'requested') {
                          return {
                            cls: hasStaged
                              ? 'bg-sky-50 border-sky-300 text-sky-900'
                              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
                            text: hasStaged
                              ? 'Resubmit Requested — New Answers Attached (Waiting for Admin)'
                              : 'Resubmit Requested — Unlock Only (Waiting for Admin)',
                          };
                        }
                        if (ro === 'applied') {
                          return {
                            cls: 'bg-violet-50 border-violet-300 text-violet-900',
                            text: `Resubmit applied — active as Rev #${req.revisionNumber}.`,
                          };
                        }
                        if (ro === 'declined') {
                          return {
                            cls: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
                            text: 'Resubmit request declined — your previous submission remains active.',
                          };
                        }
                        if (ro === 'revoked') {
                          return {
                            cls: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
                            text: 'Resubmit access withdrawn — the admin closed the unlock window; your previous submission remains active.',
                          };
                        }
                        return null;
                      })();

                      return (
                        <div
                          key={cardMode}
                          className={
                            isDisabled
                              ? 'rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 border bg-[#F1F5F9] border-[#CBD5E1]'
                              : 'white-shimmer-shell white-shimmer-rounded-2xl h-full'
                          }
                        >
                          {isDisabled ? (
                            <div className="space-y-4 flex flex-col justify-between h-full">
                              <div className="space-y-3.5">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="space-y-2 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="inline-block px-2.5 py-1 rounded-full bg-white/80 border border-[#CBD5E1] text-[#0F171E] text-[12px] font-bold">
                                        {isBefore ? 'Mode A · Interest Quiz' : 'Mode B · Counselling'}
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[12px] font-bold">
                                        <Ban className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                                        <span>Closed by Admin</span>
                                      </span>
                                    </div>
                                    <h3 className="font-display text-[20px] sm:text-[22px] font-bold text-[#0F171E] leading-tight">
                                      {isBefore ? 'Before Exam' : 'After Exam'}
                                    </h3>
                                  </div>
                                  <div className="w-16 sm:w-20 shrink-0 grayscale opacity-65">
                                    {isBefore ? (
                                      <GuidedStartIllo variant="light" />
                                    ) : (
                                      <AdmissionAdmitIllo variant="light" />
                                    )}
                                  </div>
                                </div>
                                <p className="text-[14px] text-[#334155] leading-relaxed">
                                  Before Exam interest quiz is temporarily closed by the administrator. Use After Exam counselling for your preference order.
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled
                                className="w-full inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-full text-[14px] font-bold bg-[#CBD5E1] text-[#475569] cursor-not-allowed"
                              >
                                <span>Closed by Admin</span>
                              </button>
                            </div>
                          ) : (
                            <div className="relative z-10 overflow-hidden h-full rounded-2xl p-4 sm:p-6 flex flex-col justify-between gap-4 border border-[#CBD5E1] md:border-0 bg-white md:bg-white/94 md:backdrop-blur-md shadow-[0_1px_3px_rgba(15,23,42,0.04)] md:shadow-none transition-colors">
                              <span aria-hidden="true" className="white-shimmer-sheen z-0" />
                              <div className="relative z-10 space-y-3.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-2 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="inline-block px-2.5 py-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#0F171E] text-[12px] font-bold">
                                    {isBefore ? 'Mode A · Interest Quiz' : 'Mode B · Counselling'}
                                  </span>
                                  {isDisabled && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[12px] font-bold">
                                      <Ban className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                                      <span>Closed by Admin</span>
                                    </span>
                                  )}
                                  {modeUnreadCount > 0 && !isDisabled && (
                                    <span
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[12px] font-bold"
                                      aria-live="polite"
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="w-2 h-2 rounded-full bg-red-600 shrink-0"
                                      />
                                      <span>New update</span>
                                    </span>
                                  )}
                                </div>

                                <h3 className="font-display text-[20px] sm:text-[22px] font-bold text-[#0F171E] leading-tight">
                                  {isBefore ? 'Before Exam' : 'After Exam'}
                                </h3>
                              </div>

                              <div
                                className={`w-16 sm:w-20 shrink-0 ${
                                  isDisabled ? 'grayscale opacity-65' : ''
                                }`}
                              >
                                {isBefore ? (
                                  <GuidedStartIllo variant="light" />
                                ) : (
                                  <AdmissionAdmitIllo variant="light" />
                                )}
                              </div>
                            </div>

                            <p className="text-[14px] text-[#334155] leading-relaxed">
                              {isBefore
                                ? resolvedSettings.disableBeforeExam
                                  ? 'Before Exam interest quiz is temporarily closed by the administrator. Use After Exam counselling for your preference order.'
                                  : '18 quick subject, Economics, CDS & B.Tech preference questions plus optional expected marks out of 240.'
                                : 'Same 18 questions adapted for counselling — add exact exam marks, category, chance labels & PDF report.'}
                            </p>

                            {cardBanner && !isDisabled && (
                              <p
                                className={`rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold leading-snug ${cardBanner.cls}`}
                              >
                                {cardBanner.text}
                              </p>
                            )}
                          </div>

                          <div className="relative z-10 space-y-3 pt-1">
                            <button
                              type="button"
                              disabled={isDisabled}
                              onClick={() => handleStartChosenMode(cardMode)}
                              className={`w-full inline-flex items-center justify-center gap-2 px-5 min-h-[48px] rounded-full text-[14px] font-bold transition-all ${
                                isDisabled
                                  ? 'bg-[#CBD5E1] text-[#475569] cursor-not-allowed'
                                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer'
                              }`}
                            >
                              <span>
                                {isDisabled
                                  ? 'Closed by Admin'
                                  : isBefore
                                    ? 'Start Before Exam'
                                    : 'Start After Exam'}
                              </span>
                              {!isDisabled && (
                                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                              )}
                            </button>

                            {req && !isDisabled && (() => {
                              const cardStageTheme = getStudentApprovalStageTheme(req, false);
                              return (
                                <div className="pt-2.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {cardStageTheme.originBadgeLabel && (
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold ${cardStageTheme.originBadgeClass}`}
                                      >
                                        {cardStageTheme.originBadgeLabel}
                                      </span>
                                    )}
                                    <span className="text-[12px] font-medium text-[#475569]">
                                      {req.status === 'sent' ? 'Sent' : req.status === 'in_review' ? 'In Review' : 'Pending'}
                                    </span>
                                  </div>
                                  {rs === 'none' && (
                                    <button
                                      type="button"
                                      disabled={resubmitRequesting}
                                      onClick={() => {
                                        setStudentResubmitConfirmError(null);
                                        setStudentResubmitConfirm({
                                          kind: 'request_unlock',
                                          mode: cardMode,
                                        });
                                      }}
                                      className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full text-[13px] font-bold cursor-pointer disabled:opacity-50 transition-colors ${cardStageTheme.primaryButtonClass}`}
                                    >
                                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                      <span>
                                        {resubmitRequesting ? 'Requesting...' : 'Resubmit'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {session.modeA.hasClass12Maths && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3">
                      <span className="text-[14px] text-[#334155] font-medium">
                        You already have saved answers in this session.
                      </span>
                      <button
                        type="button"
                        onClick={() => setStage('results')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer"
                      >
                        <span>Jump to your predicted order</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* STAGE 2: START CONFIRMATION */}
              {stage === 'confirm_session' && (
                <div className="py-1 sm:py-4 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
                  <div className="space-y-3 sm:space-y-5 max-w-lg flex-1">
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E]">
                      Start your mentoring session?
                    </h2>
                    <p className="text-[13px] sm:text-sm text-zinc-600 leading-relaxed">
                      {pendingMode === 'after_exam'
                        ? 'We will go through 18 quick after-exam counselling questions to build your IISER preference order, chance labels, and PDF report.'
                        : 'We will go through 18 quick interest questions to predict your personal IISER preference order.'}
                    </p>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        onClick={handleConfirmSessionStart}
                        className="px-6 py-2.5 min-h-[46px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[14px] font-semibold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer text-center transition-all"
                      >
                        Start
                      </button>
                      <button
                        type="button"
                        onClick={() => setStage('mode_picker')}
                        className="px-5 py-2.5 min-h-[46px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer text-center"
                      >
                        Not now
                      </button>
                    </div>
                  </div>
                  <div className="w-24 sm:w-52 shrink-0 self-center sm:self-auto">
                    <GuidedStartIllo variant="light" />
                  </div>
                </div>
              )}

              {/* STAGE 3: MODE A QUIZ */}
              {stage === 'mode_a_quiz' && renderQuizQuestion('before_exam')}

              {/* STAGE 4: MANDATORY UNIFIED PRIVACY & CONSENT GATE */}
              {stage === 'privacy_gate' && (
                <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
                  <div className="space-y-3 sm:space-y-5 max-w-2xl flex-1">
                    <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[11px] sm:text-xs font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Privacy &amp; Consent</span>
                    </div>

                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F171E] leading-tight">
                      {pendingMode === 'after_exam' || session.mode === 'after_exam'
                        ? 'Before we begin After-Exam Counselling'
                        : 'Before we begin Before-Exam Counselling'}
                    </h2>

                    <p className="text-[13px] sm:text-base text-zinc-700 leading-relaxed bg-[#F4F5F7] border border-[#E2E5EA] rounded-2xl p-3.5 sm:p-5">
                      {MANDATORY_CONSENT_NOTICE}
                    </p>

                    <label className="flex items-start gap-2.5 sm:gap-3 rounded-xl bg-white border border-[#DFE3E8] p-3 sm:p-3.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={consentChecked}
                        onChange={(e) => {
                          setConsentChecked(e.target.checked);
                          if (consentError) setConsentError(null);
                        }}
                        className="mt-0.5 sm:mt-1 h-4 w-4 rounded border-zinc-400 text-[#0F171E] focus:ring-[#0F171E] shrink-0"
                      />
                      <span className="text-[13px] sm:text-sm text-zinc-800 leading-snug">
                        I have read and agree to save my answers, report, and PDF in our database. If I am under 18, my parent or guardian agrees.
                      </span>
                    </label>

                    {consentError && (
                      <div
                        role="alert"
                        className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800"
                      >
                        {consentError}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        disabled={!consentChecked || consentBusy}
                        onClick={() => {
                          if (!consentChecked || !uid) return;
                          void (async () => {
                            setConsentBusy(true);
                            setConsentError(null);
                            try {
                              await saveMyArchiveConsent(uid);
                              setHasValidConsent(true);
                              setSecondaryNotSureSelected(false);
                              setExplicitPicksNoneSelected(false);
                              const targetMode = pendingMode ?? session.mode;
                              setSession((prev) => ({
                                ...prev,
                                mode: targetMode,
                                saveToCloudAgreed: true,
                                archiveConsentVersion: REQUIRED_CONSENT_VERSION,
                              }));
                              if (targetMode === 'after_exam') {
                                setModeBStep(0);
                                setStage('mode_b_quiz');
                              } else {
                                setModeAStep(0);
                                setStage('mode_a_quiz');
                              }
                            } catch {
                              setConsentError('Could not save your consent right now. Please try again.');
                            } finally {
                              setConsentBusy(false);
                            }
                          })();
                        }}
                        className="w-full sm:w-auto sm:flex-none px-5 sm:px-6 py-2.5 min-h-[46px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] disabled:bg-[#CBD5E1] disabled:md:bg-[#E2E8F0] disabled:text-[#475569] disabled:md:text-[#475569] disabled:md:ring-0 disabled:md:shadow-none text-white text-[14px] font-semibold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer disabled:cursor-not-allowed transition-all"
                      >
                        {consentBusy ? 'Saving...' : 'I agree and continue'}
                      </button>

                      <button
                        type="button"
                        disabled={consentBusy}
                        onClick={() => {
                          setConsentChecked(false);
                          setConsentError(null);
                          setStage('mode_picker');
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 min-h-[46px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer disabled:opacity-50"
                      >
                        Back
                      </button>
                    </div>
                  </div>

                  <div className="w-20 sm:w-48 shrink-0 self-center sm:self-auto">
                    <PrivacyShieldIllo variant="light" />
                  </div>
                </div>
              )}

              {/* STAGE 5: MODE B QUIZ */}
              {stage === 'mode_b_quiz' && renderQuizQuestion('after_exam')}

              {/* STAGE 5B: SYSTEM 2 — ADMIN APPROVAL SUBMISSION SCREEN */}
              {stage === 'approval_submit' && (() => {
                const activeReq = approvalRequests[session.mode] ?? null;
                const resubmitState = activeReq?.resubmitState ?? 'none';
                const resubmitOutcome = activeReq?.resubmitOutcome ?? 'none';
                const hasStagedPending = Boolean(activeReq?.pendingResubmitData);
                const candidateName =
                  session.modeB.studentName.trim() || user?.displayName?.trim() || 'Aspirant';
                const hasDraftChanges = activeReq
                  ? !areSubmissionAnswersEqual(activeReq, {
                      studentName: candidateName,
                      modeA: session.modeA,
                      modeB: session.modeB,
                      customOrderIds: session.customOrderIds,
                    })
                  : false;
                const statusLabel =
                  activeReq?.status === 'sent'
                    ? 'Sent'
                    : activeReq?.status === 'in_review'
                      ? 'In Review'
                      : activeReq
                        ? 'Pending Review'
                        : null;
                const statusClasses =
                  activeReq?.status === 'sent'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : activeReq?.status === 'in_review'
                      ? 'bg-sky-50 border-sky-200 text-sky-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800';
                const openQuizForEditing = () => {
                  const mode = session.mode;
                  const existingForMode =
                    mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
                  if (existingForMode) {
                    pendingEditRevisionRef.current[mode] = true;
                  }
                  if (!hasValidConsent) {
                    setPendingMode(mode);
                    setConsentChecked(false);
                    setConsentError(null);
                    setStage('privacy_gate');
                    return;
                  }
                  setApprovalJustSubmitted(false);
                  if (mode === 'after_exam') {
                    setModeBStep(0);
                    setStage('mode_b_quiz');
                  } else {
                    setModeAStep(0);
                    setStage('mode_a_quiz');
                  }
                };
                const approvalStageTheme = getStudentApprovalStageTheme(activeReq, hasDraftChanges);
                return (
                  <div className="max-w-2xl mx-auto py-1 sm:py-6 space-y-4 sm:space-y-6">
                    <div className={`rounded-[20px] sm:rounded-3xl border p-4 sm:p-8 space-y-3.5 sm:space-y-5 transition-colors ${approvalStageTheme.shellClass}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full border text-[11px] sm:text-xs font-bold ${approvalStageTheme.stageBadgeClass}`}>
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{approvalStageTheme.stageBadgeLabel}</span>
                          </span>
                          {approvalStageTheme.originBadgeLabel && (
                            <span className={`px-2.5 py-0.5 sm:py-1 rounded-full border text-[11px] sm:text-xs font-bold ${approvalStageTheme.originBadgeClass}`}>
                              {approvalStageTheme.originBadgeLabel}
                            </span>
                          )}
                        </div>
                        <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-white border border-[#DFE3E8] text-[11px] sm:text-xs font-semibold text-zinc-700">
                          {session.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                        </span>
                      </div>

                      <div className="space-y-1.5 sm:space-y-2">
                        <h2 className="font-display text-xl sm:text-3xl font-bold text-[#0F171E] leading-tight">
                          {approvalJustSubmitted || activeReq
                            ? 'Counselling Guide Request Submitted!'
                            : 'Ready to Submit Your Counselling Guide Request'}
                        </h2>
                        <p className="text-[13px] sm:text-[15px] text-zinc-700 leading-relaxed">
                          Your quiz answers are saved in our database for manual review. Please wait up to{' '}
                          <strong className="text-[#0F171E]">
                            {workflowConfig.reviewWindowText || '2 days'}
                          </strong>{' '}
                          while the administrator reviews your answers and prepares your personalized counselling suggestion document.
                        </p>
                      </div>

                      {(activeReq || approvalJustSubmitted) && (
                        <div
                          role="status"
                          className="rounded-2xl bg-red-50 border-2 border-red-300 px-3.5 sm:px-4 py-3 sm:py-3.5 text-center space-y-1.5"
                        >
                          <p className="text-[14px] sm:text-[18px] font-bold text-red-700 leading-snug">
                            The admin may send your guide by email
                          </p>
                          <p className="text-[13px] sm:text-[16px] font-semibold text-red-700 leading-snug">
                            Or you may be able to download it here on the website once the admin approves it.
                          </p>
                          {activeReq?.deliveryMethod === 'email' && (
                            <p className="text-xs sm:text-sm font-bold text-[#0F171E] pt-1">
                              Admin selected email delivery for your request. Please check your inbox and spam folder.
                            </p>
                          )}
                          {hasActiveWebsiteAccess(activeReq) && (
                            <div className="pt-2">
                              <button
                                type="button"
                                onClick={openMyGuidancePdf}
                                className="nav-obsidian-spark w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-full text-sm font-bold text-white cursor-pointer"
                              >
                                <Sparkles className="w-4 h-4 text-blue-200" aria-hidden="true" />
                                <span>Open My Guidance PDF</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {activeReq && uid && (
                        <div className="rounded-2xl bg-white border border-[#DFE3E8] p-3.5 sm:p-4 space-y-2.5">
                          <p className="text-xs sm:text-sm font-bold text-[#0F171E]">
                            Preferred way to receive your guide (preference only — admin decides)
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(
                              [
                                { id: 'email', label: 'Prefer Email' },
                                { id: 'website', label: 'Prefer Website Download' },
                              ] as const
                            ).map((opt) => {
                              const selected = activeReq.studentDeliveryPref === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={deliveryPrefSaving}
                                  aria-pressed={selected}
                                  onClick={async () => {
                                    setDeliveryPrefSaving(true);
                                    try {
                                      await studentSetDeliveryPref({
                                        userId: uid,
                                        mode: activeReq.mode,
                                        pref: opt.id,
                                      });
                                      setApprovalRequests((prev) => ({
                                        ...prev,
                                        [activeReq.mode]: prev[activeReq.mode]
                                          ? { ...prev[activeReq.mode]!, studentDeliveryPref: opt.id }
                                          : prev[activeReq.mode],
                                      }));
                                    } finally {
                                      setDeliveryPrefSaving(false);
                                    }
                                  }}
                                  className={`min-h-[44px] px-4 rounded-xl border text-sm font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
                                    selected
                                      ? 'bg-[#0F171E] text-white border-[#0F171E]'
                                      : 'bg-[#F8FAFC] text-[#0F171E] border-[#CBD5E1] hover:border-[#0F171E]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {activeReq && (
                        <div className="rounded-2xl bg-white border border-[#DFE3E8] p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${statusClasses}`}>
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Status: {statusLabel}</span>
                            </span>
                            <span className="text-xs font-mono font-semibold text-zinc-600">
                              Revision #{activeReq.revisionNumber}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-700">
                            <span>
                              Counselling Code:{' '}
                              <strong className="font-mono text-[#0F171E] break-all">
                                {activeReq.counsellingCode || 'Pending'}
                              </strong>
                            </span>
                            {user?.email && (
                              <span>
                                Email: <strong className="text-[#0F171E] break-all">{user.email}</strong>
                              </span>
                            )}
                          </div>
                          {activeReq.status === 'sent' && (
                            <p className="text-xs text-emerald-700 font-medium">
                              Your personalized document has been marked as sent. Check your email inbox (including spam/promotions). If you need to update your answers, request a resubmit below.
                            </p>
                          )}
                          {resubmitState === 'requested' && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-800 flex items-center gap-2">
                              <Clock className="w-4 h-4 shrink-0 text-amber-600" aria-hidden="true" />
                              <span>
                                {hasStagedPending
                                  ? 'Resubmit Requested — New Answers Attached. Your previous submission remains active until the admin approves.'
                                  : 'Resubmit request sent — waiting for admin approval. You can still edit answers to attach them to this request.'}
                              </span>
                            </div>
                          )}
                          {resubmitState === 'allowed' && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
                              <span>
                                Admin approved your resubmit request. You can now edit your quiz answers and resubmit.
                              </span>
                            </div>
                          )}
                          {resubmitState === 'none' && resubmitOutcome === 'applied' && (
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
                              <span>
                                Your updated answers were approved and applied as Revision #{activeReq.revisionNumber}.
                              </span>
                            </div>
                          )}
                          {resubmitState === 'none' && resubmitOutcome === 'declined' && (
                            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
                              <span>
                                Resubmit request declined — your previous submission remains active.
                              </span>
                            </div>
                          )}
                          {resubmitState === 'none' && resubmitOutcome === 'revoked' && (
                            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-center gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
                              <span>
                                Resubmit access withdrawn — the admin closed the unlock window; your previous submission remains active.
                              </span>
                            </div>
                          )}
                          {activeReq && resubmitState !== 'allowed' && hasDraftChanges && (
                            <p className="text-[11.5px] font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
                              You have edited answers ready to send. Clicking below attaches them for admin review while keeping Revision #{activeReq.revisionNumber} active until approved.
                            </p>
                          )}
                        </div>
                      )}

                      {approvalError && (
                        <div
                          role="alert"
                          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm text-red-800 flex items-start gap-2"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                          <span>{approvalError}</span>
                        </div>
                      )}

                      {cloudStatusMsg && !approvalError && (
                        <p className="text-xs font-medium text-zinc-600">{cloudStatusMsg}</p>
                      )}

                      <div className="pt-1 space-y-3">
                        {!activeReq && (
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={() => void handleSubmitApprovalRequest()}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[14px] sm:text-[15px] font-bold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                          >
                            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {approvalSubmitting
                                ? 'Submitting Request...'
                                : 'Submit Counselling Guide Request'}
                            </span>
                          </button>
                        )}

                        {activeReq && resubmitState !== 'allowed' && hasDraftChanges && (
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={() => {
                              setStudentResubmitConfirmError(null);
                              setStudentResubmitConfirm({
                                kind: 'send_staged_answers',
                                mode: session.mode,
                              });
                            }}
                            className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-full text-[14px] sm:text-[15px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all ${approvalStageTheme.primaryButtonClass}`}
                          >
                            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {approvalSubmitting
                                ? 'Sending Updated Quiz Answers...'
                                : resubmitState === 'requested'
                                  ? 'Update Resubmitted Quiz Answers'
                                  : 'Resubmit My Quiz Answers'}
                            </span>
                          </button>
                        )}

                        {activeReq && resubmitState === 'none' && !hasDraftChanges && (
                          <div className="space-y-2">
                            <p className="text-[12.5px] text-[#475569] text-center leading-snug">
                              Want to change quiz answers first? Tap <strong>Edit Answers</strong> below, then click <strong>Resubmit My Quiz Answers</strong>.
                            </p>
                            <button
                              type="button"
                              disabled={resubmitRequesting}
                              onClick={() => {
                                setStudentResubmitConfirmError(null);
                                setStudentResubmitConfirm({
                                  kind: 'request_unlock',
                                  mode: session.mode,
                                });
                              }}
                              className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-full text-[14px] sm:text-[15px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${approvalStageTheme.primaryButtonClass}`}
                            >
                              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                {resubmitRequesting
                                  ? 'Sending Resubmit Request...'
                                  : 'Resubmit (Unlock Only)'}
                              </span>
                            </button>
                          </div>
                        )}

                        {activeReq && resubmitState === 'requested' && !hasDraftChanges && (
                          <button
                            type="button"
                            disabled
                            className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-full border text-[14px] sm:text-[15px] font-bold cursor-not-allowed ${
                              hasStagedPending
                                ? 'bg-sky-100 border-sky-300 text-sky-900'
                                : 'bg-amber-100 border-amber-300 text-amber-900'
                            }`}
                          >
                            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {hasStagedPending
                                ? 'Quiz Answers Resubmitted — Waiting for Admin'
                                : 'Unlock Requested — Waiting for Admin'}
                            </span>
                          </button>
                        )}

                        {activeReq && resubmitState === 'allowed' && (
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={() => {
                              setStudentResubmitConfirmError(null);
                              setStudentResubmitConfirm({
                                kind: 'direct_resubmit',
                                mode: session.mode,
                              });
                            }}
                            className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-full text-[14px] sm:text-[15px] font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-all ${approvalStageTheme.primaryButtonClass}`}
                          >
                            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>
                              {approvalSubmitting
                                ? 'Resubmitting Quiz Answers...'
                                : 'Resubmit My Quiz Answers'}
                            </span>
                          </button>
                        )}

                        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-2.5">
                          <button
                            type="button"
                            disabled={approvalSubmitting}
                            onClick={openQuizForEditing}
                            className="w-full sm:w-auto px-5 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer disabled:opacity-50"
                          >
                            {activeReq && resubmitState === 'allowed'
                              ? 'Edit Answers & Resubmit'
                              : 'Edit Answers'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {(hasCloudRecord ||
                      hasValidConsent ||
                      Boolean(activeReq) ||
                      Boolean(session.beforeExamCode || session.afterExamCode)) && (
                      <div
                        id="decider-privacy"
                        className="scroll-mt-20 rounded-2xl bg-[#FEF2F2]/60 border border-[#FECACA] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <h3 className="text-[14px] font-bold text-[#991B1B]">
                            Data &amp; Privacy
                          </h3>
                          <p className="text-[13px] text-[#7F1D1D] leading-snug">
                            Permanently remove your saved quiz answers, request record, and archived reports from our database.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={cloudBusy || approvalSubmitting || resubmitRequesting}
                          onClick={() => setDeleteConfirmOpen(true)}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-full bg-white border border-[#FCA5A5] hover:bg-[#FEE2E2] text-[13px] font-bold text-[#991B1B] cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Delete my data</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* STAGE 5C: MY GUIDANCE PDF (SEPARATE BEFORE & AFTER EXAM SPLIT) */}
              {stage === 'my_guidance_pdf' && hasWebsitePdfAccess && uid && (
                <MyGuidancePdfPanel
                  userId={uid}
                  beforeExamRequest={beforeExamWebReq}
                  afterExamRequest={afterExamWebReq}
                  initialMode={session.mode}
                  content={content}
                  onRequestUpdated={(updated) => {
                    setApprovalRequests((prev) => ({
                      ...prev,
                      [updated.mode]: updated,
                    }));
                  }}
                />
              )}

              {/* INHERENT FEATURE: DOX - DOCUMENT LIST FOR IISER (SUBSCRIBER ONLY) */}
              {stage === 'dox_documents' && isEligible && (
                <DoxDocumentListPanel />
              )}

              {/* INHERENT FEATURE: ALTERNATE CAREER GUIDANCE (FREE) */}
              {stage === 'alternate_careers' && (
                <AlternateCareerGuidancePanel />
              )}

              {/* STAGE 6: RESULTS & COUNSELLING HELPER */}
              {stage === 'results' && (
                <div className="space-y-4 sm:space-y-7">
                  {/* 1. Name + Subscriber Badge + Reported/Exam Marks + Quick Actions */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 rounded-2xl bg-[#F4F5F7] border border-[#E2E5EA] p-3.5 sm:p-5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <h2 className="font-display text-[18px] sm:text-2xl font-bold text-[#0F171E] leading-tight">
                          {session.modeB.studentName.trim() ||
                            user?.displayName ||
                            'IAT 2027 Aspirant'}
                        </h2>
                        <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-[#0F171E] text-white text-[10.5px] sm:text-xs font-bold">
                          Subscriber
                        </span>
                        <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-white border border-[#DFE3E8] text-[10.5px] sm:text-xs font-semibold text-zinc-700">
                          {session.mode === 'after_exam' ? 'After Exam' : 'Before Exam'}
                        </span>
                        <span className="px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full bg-white border border-[#DFE3E8] text-[10.5px] sm:text-xs font-mono font-semibold text-[#0F171E] break-all">
                          Code: {generateCounsellingCode(session)}
                        </span>
                      </div>

                      <p className="text-[11.5px] sm:text-xs font-semibold text-zinc-700">
                        {session.mode === 'before_exam'
                          ? session.modeA.expectedMarksBeforeExam.trim()
                            ? `Expected marks (as reported): ${session.modeA.expectedMarksBeforeExam.trim()} / 240`
                            : 'Expected marks: Not reported'
                          : session.modeB.marks.trim()
                            ? `Exact marks scored: ${session.modeB.marks.trim()} / 240`
                            : 'Exact marks scored: Not entered'}
                      </p>

                      {cloudStatusMsg && (
                        <p className="text-[11.5px] sm:text-xs text-zinc-600">{cloudStatusMsg}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => {
                          const mode = session.mode;
                          const existingForMode =
                            mode === 'before_exam' ? session.beforeExamCode : session.afterExamCode;
                          if (existingForMode) {
                            pendingEditRevisionRef.current[mode] = true;
                          }
                          if (!hasValidConsent) {
                            setPendingMode(mode);
                            setConsentChecked(false);
                            setConsentError(null);
                            setStage('privacy_gate');
                            return;
                          }
                          if (mode === 'after_exam') {
                            setModeBStep(0);
                            setStage('mode_b_quiz');
                          } else {
                            setModeAStep(0);
                            setStage('mode_a_quiz');
                          }
                        }}
                        className="w-full sm:w-auto px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[13px] font-semibold text-[#0F171E] cursor-pointer"
                      >
                        Edit Answers
                      </button>
                    </div>
                  </div>

                  {/* Compact Section Jump Links */}
                  {resultsJumpLinks.length > 0 && (
                    <nav
                      aria-label="Jump to section"
                      className="decider-no-print flex flex-wrap items-center gap-2"
                    >
                      {resultsJumpLinks.map((lnk) => (
                        <button
                          key={lnk.id}
                          type="button"
                          onClick={() => scrollToResultSection(lnk.id)}
                          className="inline-flex items-center justify-center px-3.5 min-h-[44px] rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-[13px] font-semibold text-[#0F171E] cursor-pointer transition-colors"
                        >
                          {lnk.label}
                        </button>
                      ))}
                    </nav>
                  )}

                  {/* 2. "What we noticed" (After-Exam only) */}
                  {session.mode === 'after_exam' && (
                  <div
                    id="decider-notices"
                    className="scroll-mt-20 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 sm:p-5 space-y-2.5 sm:space-y-3"
                  >
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#0F171E]">
                      What we noticed
                    </h3>
                    <ul className="space-y-1.5 sm:space-y-2 text-[14px] text-[#334155]">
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
                  )}

                  {/* 3. Predicted Preference Order + Expandable College Cards */}
                  <div id="decider-order" className="scroll-mt-20 space-y-3 sm:space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                      <div>
                        <h3 className="font-display text-[17px] sm:text-xl font-bold text-[#0F171E] leading-snug">
                          Predicted Preference Order (1–{displayRows.length})
                        </h3>
                        <p className="text-[11px] sm:text-xs text-zinc-500 leading-snug">
                          {session.mode === 'before_exam'
                            ? 'Predicted automatically from your choices. Use Up / Down to fine-tune your projected order.'
                            : 'Predicted automatically from your choices. Use Up / Down to fine-tune or expand any card for full details.'}
                        </p>
                      </div>
                      {session.customOrderIds && !isCurrentModeLocked && (
                        <button
                          type="button"
                          onClick={handleResetSuggestedOrder}
                          className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#F4F5F7] hover:bg-zinc-200 text-[11px] sm:text-xs font-semibold text-[#0F171E] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reset to predicted</span>
                        </button>
                      )}
                    </div>

                    {isCurrentModeLocked && (
                      <div
                        role="note"
                        className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs sm:text-sm text-blue-900 flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="font-semibold">
                          Your counselling order is locked by the admin, so reordering is disabled here.
                        </span>
                        <button
                          type="button"
                          onClick={openMyGuidancePdf}
                          className="underline font-bold cursor-pointer"
                        >
                          Open My Guidance PDF
                        </button>
                      </div>
                    )}

                    {session.mode === 'before_exam' && (
                      <div
                        role="note"
                        className="rounded-xl border-2 border-[#8B0000] bg-[#FEF2F2] px-3 sm:px-4 py-2.5 sm:py-3.5 text-[#8B0000] space-y-1 sm:space-y-1.5"
                      >
                        <p className="text-[12.5px] sm:text-base font-extrabold uppercase tracking-wide leading-snug">
                          {BEFORE_EXAM_NOTICE_HEADING}
                        </p>
                        <p className="text-[11.5px] sm:text-sm font-bold leading-snug">
                          {BEFORE_EXAM_NOTICE_BODY}
                        </p>
                      </div>
                    )}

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

                    <div className="space-y-2 sm:space-y-2.5">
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
                            className={`rounded-xl sm:rounded-2xl border overflow-hidden transition-colors ${
                              !row.eligibleMaths
                                ? 'bg-red-50/40 border-red-200'
                                : 'bg-white border-[#E5E7EB]'
                            }`}
                          >
                            <div className="p-2.5 sm:p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 sm:gap-3">
                              {session.mode === 'after_exam' ? (
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedCardIds((prev) => ({
                                    ...prev,
                                    [primaryProgId]: !prev[primaryProgId],
                                  }))
                                }
                                className="flex-1 min-w-0 sm:min-w-[200px] text-left flex items-start sm:items-center gap-2.5 sm:gap-3 cursor-pointer"
                              >
                                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0F171E] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5 sm:mt-0">
                                  {row.displayRank}
                                </span>
                                <div className="min-w-0">
                                  <span className="inline-flex flex-wrap items-center gap-1 sm:gap-1.5">
                                    <span
                                      className={`font-display text-[13.5px] sm:text-base font-bold leading-snug ${
                                        !row.eligibleMaths ? 'text-red-600' : 'text-[#0F171E]'
                                      }`}
                                      style={
                                        row.eligibleMaths &&
                                        firstPickDisplay.activeFirstPickId !== null &&
                                        row.programIds.includes(firstPickDisplay.activeFirstPickId)
                                          ? { color: DARK_BLUE_FIRST_PICK_HEX }
                                          : undefined
                                      }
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
                                        className={`inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-white font-bold text-[9.5px] sm:text-[10px] uppercase tracking-wide shrink-0 leading-none ${
                                          badge.tone === 'primary' ? 'bg-[#0F172A]' : 'bg-[#CA8A04]'
                                        }`}
                                      >
                                        {badge.code}
                                      </span>
                                    ))}
                                  </span>
                                  <span className="text-[11px] sm:text-xs text-zinc-500 block leading-snug">
                                    {row.state} · {row.region} India
                                    {row.eligibleMaths
                                      ? row.ruleMoved
                                        ? ' · Moved by rule'
                                        : ' · Track order'
                                      : ' · Not eligible: needs Class 12 Maths'}
                                  </span>
                                  {row.portalNote && row.eligibleMaths && (
                                    <span className="text-[10.5px] sm:text-[11px] italic text-zinc-600 block mt-0.5 leading-snug">
                                      {row.portalNote}
                                    </span>
                                  )}
                                </div>
                              </button>
                              ) : (
                              <div className="flex-1 min-w-0 sm:min-w-[200px] text-left flex items-start sm:items-center gap-2.5 sm:gap-3">
                                <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0F171E] text-white text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5 sm:mt-0">
                                  {row.displayRank}
                                </span>
                                <div className="min-w-0">
                                  <span className="inline-flex flex-wrap items-center gap-1 sm:gap-1.5">
                                    <span
                                      className={`font-display text-[13.5px] sm:text-base font-bold leading-snug ${
                                        !row.eligibleMaths ? 'text-red-600' : 'text-[#0F171E]'
                                      }`}
                                      style={
                                        row.eligibleMaths &&
                                        firstPickDisplay.activeFirstPickId !== null &&
                                        row.programIds.includes(firstPickDisplay.activeFirstPickId)
                                          ? { color: DARK_BLUE_FIRST_PICK_HEX }
                                          : undefined
                                      }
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
                                        className={`inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-white font-bold text-[9.5px] sm:text-[10px] uppercase tracking-wide shrink-0 leading-none ${
                                          badge.tone === 'primary' ? 'bg-[#0F172A]' : 'bg-[#CA8A04]'
                                        }`}
                                      >
                                        {badge.code}
                                      </span>
                                    ))}
                                  </span>
                                  <span className="text-[11px] sm:text-xs text-zinc-500 block leading-snug">
                                    {row.state} · {row.region} India
                                    {row.eligibleMaths
                                      ? row.ruleMoved
                                        ? ' · Moved by rule'
                                        : ' · Track order'
                                      : ' · Not eligible: needs Class 12 Maths'}
                                  </span>
                                  {row.portalNote && row.eligibleMaths && (
                                    <span className="text-[10.5px] sm:text-[11px] italic text-zinc-600 block mt-0.5 leading-snug">
                                      {row.portalNote}
                                    </span>
                                  )}
                                </div>
                              </div>
                              )}

                              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 pl-0 min-[400px]:pl-9 sm:pl-0 shrink-0">
                                <div className="min-w-0">
                                  {!row.eligibleMaths ? (
                                    <span className="inline-block px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full bg-red-100 border border-red-300 text-[10px] sm:text-[11px] font-bold text-red-700 leading-tight">
                                      Not eligible: needs Class 12 Maths
                                    </span>
                                  ) : (
                                    badgeLabel && (
                                      <span
                                        className={`inline-block px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full border text-[10px] sm:text-[11px] font-bold leading-tight ${chanceBadgeClass}`}
                                      >
                                        {badgeLabel}
                                      </span>
                                    )
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={idx === 0 || isCurrentModeLocked}
                                    onClick={() => handleMovePreference(idx, -1)}
                                    aria-label={`Move ${row.displayName} up`}
                                    title={isCurrentModeLocked ? 'Locked by admin' : undefined}
                                    className="w-11 h-11 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-[#0F171E] cursor-pointer"
                                  >
                                    <ArrowUp className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === displayRows.length - 1 || isCurrentModeLocked}
                                    onClick={() => handleMovePreference(idx, 1)}
                                    aria-label={`Move ${row.displayName} down`}
                                    title={isCurrentModeLocked ? 'Locked by admin' : undefined}
                                    className="w-11 h-11 rounded-xl bg-[#F1F5F9] hover:bg-[#E2E8F0] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-[#0F171E] cursor-pointer"
                                  >
                                    <ArrowDown className="w-4 h-4" />
                                  </button>

                                  {session.mode === 'after_exam' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedCardIds((prev) => ({
                                        ...prev,
                                        [primaryProgId]: !prev[primaryProgId],
                                      }))
                                    }
                                    aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                                    className="w-11 h-11 rounded-xl hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                  </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            {session.mode === 'after_exam' && isExpanded && (
                              <div className="px-3 sm:px-4 py-3 sm:py-4 border-t border-[#ECEEF1] bg-[#FAFAFB] space-y-3 sm:space-y-4 text-xs sm:text-sm">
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
                                          ? 'space-y-2 sm:space-y-2.5 pt-2.5 sm:pt-3 border-t border-[#E2E5EA]'
                                          : 'space-y-2 sm:space-y-2.5'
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
                                        <div className="rounded-xl bg-white border border-[#E2E5EA] p-2.5 sm:p-3 text-[11.5px] sm:text-xs text-zinc-700 space-y-1">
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
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3 pt-1">
                                          <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 sm:p-3 space-y-1">
                                            <span className="font-bold text-[#0F171E] block">
                                              What it offers
                                            </span>
                                            <p className="text-zinc-700 leading-relaxed">
                                              {cardDetails.whatItOffers}
                                            </p>
                                          </div>
                                          <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 sm:p-3 space-y-1">
                                            <span className="font-bold text-[#0F171E] block">
                                              Research areas
                                            </span>
                                            <ul className="list-disc pl-4 text-zinc-700 space-y-0.5">
                                              {cardDetails.researchAreas.map((area, aIdx) => (
                                                <li key={aIdx}>{area}</li>
                                              ))}
                                            </ul>
                                          </div>
                                          <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 sm:p-3 space-y-1">
                                            <span className="font-bold text-[#0F171E] block">
                                              Good for
                                            </span>
                                            <p className="text-zinc-700 leading-relaxed">
                                              {cardDetails.goodFor}
                                            </p>
                                          </div>
                                          <div className="rounded-xl bg-white border border-[#E5E7EB] p-2.5 sm:p-3 space-y-1">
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

                    {firstPickDisplay.showDarkBlueLegend && (
                      <p
                        className="text-xs sm:text-sm font-semibold flex items-center gap-2 pt-0.5"
                        style={{ color: DARK_BLUE_FIRST_PICK_HEX }}
                      >
                        <span
                          aria-hidden="true"
                          className="inline-block w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: DARK_BLUE_FIRST_PICK_HEX }}
                        />
                        <span>{FIRST_PICK_LEGEND_TEXT}</span>
                      </p>
                    )}

                    {firstPickDisplay.freezeNote && (
                      <div className="rounded-2xl bg-blue-50 border border-blue-300 p-4 text-xs sm:text-sm font-semibold text-[#1E3A8A] leading-relaxed">
                        {firstPickDisplay.freezeNote}
                      </div>
                    )}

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
                      if (session.modeA.explicitPickConditionAccepted === true) return null;
                      if (evaluation.cappedPickNotices?.some((n) => n.programId === firstPickId)) {
                        return null;
                      }
                      const topPickProg = DECIDER_PROGRAMS.find((p) => p.id === firstPickId);
                      if (!topPickProg) return null;
                      if (session.modeA.hasClass12Maths === 'no' && topPickProg.mathsRequired) {
                        return null;
                      }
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
                  <div
                    id="decider-helper"
                    className="scroll-mt-20 rounded-2xl bg-[#F4F5F7] border border-[#E2E8F0] p-4 sm:p-6 space-y-4 sm:space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                      <div>
                        <h3 className="font-display text-base sm:text-xl font-bold text-[#0F171E]">
                          Next Steps {session.mode === 'after_exam' ? '& Counselling Helper' : ''}
                        </h3>
                        <p className="text-[11px] sm:text-xs text-zinc-600">
                          Estimate, not a guarantee. Living in a state gives no admission advantage.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyOrder()}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[44px] sm:min-h-0 py-2 sm:py-2.5 rounded-full bg-white border border-[#DFE3E8] hover:border-[#0F171E] text-[11.5px] sm:text-xs font-semibold text-[#0F171E] cursor-pointer"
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
                      <div className="space-y-3.5 sm:space-y-5">
                        {!content?.verified2027 ? (
                          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 sm:p-4 flex items-start gap-2.5 sm:gap-3">
                            <AlertCircle
                              className="w-4 h-4 sm:w-5 sm:h-5 text-amber-700 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div className="space-y-1">
                              <p className="text-xs sm:text-sm text-amber-900 leading-relaxed">
                                {resolvedSettings.counsellingNoticeLine}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3.5 sm:space-y-5">
                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
                              <span className="text-[13px] sm:text-sm font-bold text-[#0F171E] block">
                                Round Decision Guide
                              </span>
                              <div className="grid grid-cols-2 min-[420px]:grid-cols-4 sm:flex sm:flex-wrap gap-2 sm:gap-1.5">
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
                                    className={`min-h-[44px] sm:min-h-0 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-bold cursor-pointer text-center ${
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
                                className="w-full max-w-md min-h-[44px] rounded-xl bg-[#F4F5F7] border border-[#CBD5E1] px-3 text-[16px] font-semibold text-[#0F171E] scroll-mb-24"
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
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                            <div className="rounded-2xl bg-white border border-[#E5E7EB] p-3.5 sm:p-4 space-y-2 sm:space-y-2.5">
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
                                    className="flex items-start gap-2.5 sm:gap-2 py-1 sm:py-0 text-xs text-zinc-700 cursor-pointer"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={Boolean(checkedDocs[i])}
                                      onChange={() =>
                                        setCheckedDocs((prev) => ({ ...prev, [i]: !prev[i] }))
                                      }
                                      className="mt-0.5 w-4 h-4 sm:w-auto sm:h-auto shrink-0 accent-blue-600"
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
                                <p className="mt-2 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 text-[11.5px] font-medium leading-snug text-[#DC2626]">
                                  Important Notice: We do not guide, advise, or take responsibility for any student fee payment. Paying the Seat Acceptance Fee (SAF) to retain an allotted seat is entirely the student&apos;s own decision. Please verify the exact, latest fee amounts directly on the official website (iiseradmission.in) before making any payment.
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
                                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-xs"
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

                  {/* 5. PDF Actions Card (desktop: White Obsidian Blue Shimmer; mobile: untouched) */}
                  <div className="white-shimmer-shell white-shimmer-rounded-2xl">
                  <div
                    id="decider-pdf"
                    className="relative z-10 overflow-hidden scroll-mt-20 rounded-2xl bg-[#F8FAFC] md:bg-white/94 md:backdrop-blur-md border border-[#E2E8F0] md:border-0 p-4 sm:p-5 space-y-3.5"
                  >
                    <span aria-hidden="true" className="white-shimmer-sheen z-0" />
                    <div className="relative z-10 space-y-1">
                      <h3 className="font-display text-[17px] sm:text-[18px] font-bold text-[#0F171E]">
                        Report &amp; PDF Actions
                      </h3>
                      <p className="text-[13.5px] text-[#475569] leading-snug">
                        Download your personalized counselling PDF or use preview, print, and copy tools.
                      </p>
                    </div>

                    {pdfError && (
                      <div
                        role="alert"
                        className="relative z-10 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-[13.5px] text-red-800"
                      >
                        <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{pdfError}</span>
                      </div>
                    )}

                    <div className="relative z-10 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                      <button
                        type="button"
                        disabled={pdfGenerating}
                        onClick={() => void handleDownloadPdf()}
                        className="inline-flex items-center justify-center gap-2 px-6 min-h-[48px] rounded-full bg-[#1D4ED8] hover:bg-[#1E40AF] md:bg-[#0F171E] md:hover:bg-[#141E2D] text-white text-[14px] font-bold md:shadow-[0_10px_22px_-10px_rgba(26,56,255,0.48),0_2px_6px_-2px_rgba(15,23,42,0.28)] md:ring-1 md:ring-[#1a38ff]/20 md:hover:ring-[#1a38ff]/45 cursor-pointer disabled:opacity-50 transition-all"
                      >
                        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
                      </button>

                      <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePreviewPdf}
                          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Preview</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePrintReport}
                          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Print</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyOrder()}
                          className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[#0F171E] text-[13px] font-semibold cursor-pointer transition-colors"
                        >
                          {copiedOrder ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <p className="relative z-10 text-[12px] text-[#475569] leading-snug">
                      Your answers, report and PDF are saved in our database and can be seen by the admin. They are deleted after 12 months or when you ask.
                    </p>
                  </div>
                  </div>

                  {/* 6. Separate Data & Privacy Card */}
                  {(hasCloudRecord ||
                    hasValidConsent ||
                    Boolean(session.beforeExamCode || session.afterExamCode)) && (
                    <div
                      id="decider-privacy"
                      className="scroll-mt-20 rounded-2xl bg-[#FEF2F2]/60 border border-[#FECACA] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <h3 className="text-[14px] font-bold text-[#991B1B]">
                          Data &amp; Privacy
                        </h3>
                        <p className="text-[13px] text-[#7F1D1D] leading-snug">
                          You can permanently delete your saved quiz answers, consent record, and archived reports anytime.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => setDeleteConfirmOpen(true)}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-full bg-white border border-[#FCA5A5] hover:bg-[#FEE2E2] text-[13px] font-bold text-[#991B1B] cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Delete my data</span>
                      </button>
                    </div>
                  )}

                  {/* 7. Helpfulness Feedback ("Did this help you decide?") */}
                  <div className="pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <span className="text-[14px] font-semibold text-[#0F171E]">
                      Did this help you decide?
                    </span>
                    <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full sm:w-auto">
                      {(['yes', 'partly', 'no'] as const).map((opt) => {
                        const label = opt === 'yes' ? 'Yes' : opt === 'partly' ? 'Partly' : 'No';
                        const active = session.helpfulFeedback === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleHelpfulVote(opt)}
                            className={`px-4 min-h-[44px] rounded-full text-[13px] font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#0F171E] text-white'
                                : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]'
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

        {/* Visible IISER links + non-affiliation note on BOTH desktop & phones */}
        {!pdfPreviewOpen && nonAffiliationInline}
      </div>

      {/* Single accessible in-app confirmation modal for Delete my data */}
      {deleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F171E]/55 backdrop-blur-[2px]"
          onClick={() => {
            if (!cloudBusy) setDeleteConfirmOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-data-dialog-title"
            className="w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h2
                id="delete-data-dialog-title"
                className="font-display text-[19px] font-bold text-[#0F171E]"
              >
                Delete your saved data?
              </h2>
              <p className="text-[14px] text-[#334155] leading-relaxed">
                This will remove your saved College Decider quiz answers, consent record, request status, and archived PDF reports from our database. This cannot be undone.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
              <button
                ref={cancelDeleteBtnRef}
                type="button"
                disabled={cloudBusy}
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-5 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={cloudBusy}
                onClick={() => {
                  setDeleteConfirmOpen(false);
                  void handleDeleteCloudAnswers();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[14px] font-bold cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Yes, delete my data</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Student Resubmit Confirmation Modal (Direct Cancel + Confirm, no checkboxes) */}
      {studentResubmitConfirm && (() => {
        const isBusy = approvalSubmitting || resubmitRequesting;
        const { kind, mode } = studentResubmitConfirm;
        const modeLabel = mode === 'after_exam' ? 'After Exam' : 'Before Exam';
        const otherModeLabel = mode === 'after_exam' ? 'Before Exam' : 'After Exam';
        const willPausePdfAccess = hasActiveWebsiteAccess(approvalRequests[mode] ?? null);
        const isUnlockOnly = kind === 'request_unlock';
        const isStaged = kind === 'send_staged_answers';
        const isDirect = kind === 'direct_resubmit';
        const accentCardClass = isUnlockOnly
          ? 'border-amber-300'
          : isStaged
            ? 'border-sky-300'
            : 'border-emerald-300';
        const headerBandClass = isUnlockOnly
          ? 'bg-amber-50 border-amber-200'
          : isStaged
            ? 'bg-sky-50 border-sky-200'
            : 'bg-emerald-50 border-emerald-200';
        const confirmBtnClass = isUnlockOnly
          ? 'bg-amber-600 hover:bg-amber-700 text-white'
          : isStaged
            ? 'bg-sky-700 hover:bg-sky-800 text-white'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white';

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F171E]/55 backdrop-blur-[2px]"
            onClick={() => {
              if (!isBusy) {
                setStudentResubmitConfirm(null);
                setStudentResubmitConfirmError(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="student-resubmit-confirm-title"
              className={`w-full max-w-md rounded-2xl bg-white border ${accentCardClass} shadow-xl overflow-hidden`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={`px-5 py-4 border-b flex items-start justify-between gap-3 ${headerBandClass}`}>
                <div className="space-y-1 min-w-0">
                  <h2
                    id="student-resubmit-confirm-title"
                    className="font-display text-[18px] font-bold text-[#0F171E] leading-snug"
                  >
                    {isUnlockOnly && 'Ask Admin to Unlock Editing?'}
                    {isStaged && 'Resubmit My Quiz Answers?'}
                    {isDirect && 'Resubmit My Quiz Answers Now?'}
                  </h2>
                  <p className="text-xs font-semibold text-[#475569]">{modeLabel} Request</p>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  aria-label="Close confirmation popup"
                  onClick={() => {
                    setStudentResubmitConfirm(null);
                    setStudentResubmitConfirmError(null);
                  }}
                  className="p-1.5 rounded-lg bg-white/80 hover:bg-white border border-black/10 text-[#334155] cursor-pointer disabled:opacity-45 shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-5 space-y-3.5 text-[14px] text-[#334155] leading-relaxed">
                {studentResubmitConfirmError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                    <span className="break-words">{studentResubmitConfirmError}</span>
                  </div>
                )}

                {willPausePdfAccess && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-300 px-3.5 py-2.5 text-[13px] font-medium text-red-900 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                    <span>
                      <strong>Your {modeLabel} PDF download access will be paused immediately.</strong>{' '}
                      You will not be able to download the old PDF again until the admin reviews your request and re-grants access. Your {otherModeLabel} PDF (if granted) stays active.
                    </span>
                  </div>
                )}

                {isUnlockOnly && (
                  <div className="space-y-2.5">
                    <p className="font-semibold text-[#0F171E]">
                      You have not filled out new details yet.
                    </p>
                    <p>
                      Clicking <strong>Confirm &amp; Ask Admin</strong> sends an unlock-only request. Nothing in your current submission changes right now.
                    </p>
                    <p className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[13px] font-medium text-amber-900">
                      Once the admin approves your request, a <strong>red notification</strong> will appear in College Decider. Only then should you edit your details and resubmit.
                    </p>
                  </div>
                )}

                {isStaged && (
                  <div className="space-y-2.5">
                    <p className="font-semibold text-[#0F171E]">
                      Your updated quiz answers will be sent directly to the admin.
                    </p>
                    <p>
                      The admin can review every changed field, approve your resubmit right away, update your guidance document, and send it to you.
                    </p>
                    <p className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-[13px] font-medium text-sky-900">
                      Your previous submission remains active until the admin approves these new answers.
                    </p>
                  </div>
                )}

                {isDirect && (
                  <div className="space-y-2.5">
                    <p className="font-semibold text-[#0F171E]">
                      Resubmit is unlocked — this will replace your previous revision right away.
                    </p>
                    <p>
                      Confirming saves these updated answers as your new active revision and moves your request back to <strong>Pending Review</strong>.
                    </p>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setStudentResubmitConfirm(null);
                    setStudentResubmitConfirmError(null);
                  }}
                  className="px-5 min-h-[44px] rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[14px] font-semibold text-[#0F171E] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleConfirmStudentResubmit()}
                  className={`inline-flex items-center justify-center gap-1.5 px-5 min-h-[44px] rounded-full text-[14px] font-bold cursor-pointer disabled:opacity-50 transition-colors ${confirmBtnClass}`}
                >
                  {isUnlockOnly
                    ? isBusy
                      ? 'Sending Request...'
                      : 'Confirm & Unlock Request'
                    : isStaged
                      ? isBusy
                        ? 'Sending Quiz Answers...'
                        : 'Confirm & Resubmit Quiz Answers'
                      : isBusy
                        ? 'Resubmitting...'
                        : 'Confirm & Resubmit Quiz Answers'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </LightWorkspaceShell>
  );
}
