/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFirebase } from '../../components/FirebaseProvider';
import {
  LightWorkspaceShell,
  type WorkspaceNavGroup,
} from '../../components/LightWorkspaceShell';
import { PageId } from '../../data/iatxPortalData';
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckSquare,
  Compass,
  Download,
  FileText,
  GraduationCap,
  HeartHandshake,
  Home,
  Loader2,
  PlayCircle,
  Printer,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { DailyChecklistPanel } from './DailyChecklistPanel';
import { ExamCountdownPanel, ExamCountdownStrip } from './ExamCountdownPanel';
import { getRoadmapExpiryStatus } from './expiry';
import {
  POMODORO_PRESETS,
  PomodoroTimerPanel,
  formatClock,
  playGentleChime,
  type PomodoroModeId,
} from './PomodoroTimerPanel';
import {
  encodeAnswersPayload,
  formatAnswersToCode,
  formatReadableDate,
  formatReadableDateRange,
  generateRoadmap,
  hydrateQuizAnswers,
} from './engine';
import { RoadmapA4Sheet } from './RoadmapA4Sheet';
import { downloadRoadmapPdf } from './roadmapPdfGenerator';
import {
  clearLocalQuizDraft,
  loadLocalQuizDraft,
  loadMyRoadmap,
  saveLocalQuizDraft,
  saveMyRoadmap,
  subscribeRoadmapConfig,
} from './storage';
import {
  DailyFormatId,
  ExamTrackCode,
  MockExpCode,
  PlanLengthMonths,
  RestDayCode,
  RoadmapFeatureConfig,
  RoadmapOutputModel,
  RoadmapQuizAnswers,
  StruggleCode,
  StudentStatusCode,
  StudyDaysPerWeek,
  StudentRoadmapDoc,
  SubjectKey,
  SubjectsStudiedCode,
} from './types';
import { DEFAULT_ROADMAP_FEATURE_CONFIG } from './syllabusContent';

interface RoadmapGeneratorFlowProps {
  onNavigatePage: (page: PageId) => void;
}

type StepState =
  | 'intro'
  | 'quiz'
  | 'review'
  | 'result'
  | 'countdown'
  | 'checklist'
  | 'timer';

function getPomodoroSessionKey(scope: string): string {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  return `iatx_roadmap_pomodoro_v1_${scope}_${dateStr}`;
}

function readPomodoroSessions(scope: string): number {
  try {
    const raw = window.localStorage.getItem(getPomodoroSessionKey(scope));
    const num = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(num) && num >= 0 ? num : 0;
  } catch {
    return 0;
  }
}

type QuizStepId =
  | 'track'
  | 'horizon'
  | 'status'
  | 'boardWindow'
  | 'stream'
  | 'weakSubjects'
  | 'studyBudget'
  | 'format'
  | 'mockAndStruggle'
  | 'confirmedDates';

const DEFAULT_QUIZ_ANSWERS: RoadmapQuizAnswers = {
  examTrack: 1,
  planLengthMonths: 4,
  studentStatus: 1,
  subjectsStudied: 3,
  physicsConfidence: 2,
  chemistryConfidence: 2,
  mathsConfidence: 2,
  biologyConfidence: 2,
  weekdayHours: 3,
  weekendHours: 3,
  mockExperience: 1,
  biggestStruggle: 1,
  restDay: 2,
  weakSubjects: [],
  currentDailyHours: 5,
  targetDailyHours: 10,
  studyDaysPerWeek: 6,
  preferredFormat: 'two-per-day',
  boardExamStart: '',
  boardExamEnd: '',
  customExamDates: {},
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const RoadmapGeneratorFlow: React.FC<RoadmapGeneratorFlowProps> = ({
  onNavigatePage,
}) => {
  const { user, authReady, isAdmin, openAuthModal } = useFirebase();

  const [config, setConfig] = useState<RoadmapFeatureConfig>(DEFAULT_ROADMAP_FEATURE_CONFIG);
  const [configLoaded, setConfigLoaded] = useState(false);

  const [step, setStep] = useState<StepState>('intro');
  const [currentStepId, setCurrentStepId] = useState<QuizStepId>('track');
  const [answers, setAnswers] = useState<RoadmapQuizAnswers>(DEFAULT_QUIZ_ANSWERS);
  const [startDateIso, setStartDateIso] = useState<string>(getTodayIso());

  const [savedDoc, setSavedDoc] = useState<StudentRoadmapDoc | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(true);

  const [cloudSaveStatus, setCloudSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [cloudSaveError, setCloudSaveError] = useState<string>('');

  const [confirmRetakeModalOpen, setConfirmRetakeModalOpen] = useState(false);
  const [verifyEmailNotice, setVerifyEmailNotice] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Shared Pomodoro timer state (persists across sidebar panel switches)
  const storageScope = user?.uid || 'guest';
  const [pomoMode, setPomoMode] = useState<PomodoroModeId>('focus25');
  const [pomoRemainingSec, setPomoRemainingSec] = useState<number>(25 * 60);
  const [pomoRunning, setPomoRunning] = useState<boolean>(false);
  const [pomoSoundEnabled, setPomoSoundEnabled] = useState<boolean>(true);
  const [pomoCompletedToday, setPomoCompletedToday] = useState<number>(() =>
    readPomodoroSessions(user?.uid || 'guest')
  );
  const pomoTargetEndMsRef = useRef<number | null>(null);

  useEffect(() => {
    setPomoCompletedToday(readPomodoroSessions(storageScope));
  }, [storageScope]);

  // Periodically refresh current clock for accurate 30-day PDF expiry auto-hide
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Wall-clock accurate Pomodoro tick loop
  useEffect(() => {
    if (!pomoRunning) return;
    if (pomoTargetEndMsRef.current === null) {
      pomoTargetEndMsRef.current = Date.now() + pomoRemainingSec * 1000;
    }
    const id = window.setInterval(() => {
      const target = pomoTargetEndMsRef.current;
      if (target === null) return;
      const nextSec = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setPomoRemainingSec(nextSec);
      if (nextSec <= 0) {
        pomoTargetEndMsRef.current = null;
        setPomoRunning(false);
        const currentPreset =
          POMODORO_PRESETS.find((p) => p.id === pomoMode) ?? POMODORO_PRESETS[0];
        if (pomoSoundEnabled) {
          playGentleChime();
        }
        if (currentPreset.kind === 'focus') {
          setPomoCompletedToday((prev) => {
            const next = prev + 1;
            try {
              window.localStorage.setItem(getPomodoroSessionKey(storageScope), String(next));
            } catch {
              // ignore storage errors
            }
            return next;
          });
          setPomoMode('short5');
          setPomoRemainingSec(5 * 60);
        } else {
          setPomoMode('focus25');
          setPomoRemainingSec(25 * 60);
        }
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, pomoSoundEnabled, pomoRemainingSec, storageScope]);

  const handlePomoSelectMode = useCallback((nextMode: PomodoroModeId) => {
    const preset =
      POMODORO_PRESETS.find((p) => p.id === nextMode) ?? POMODORO_PRESETS[0];
    pomoTargetEndMsRef.current = null;
    setPomoRunning(false);
    setPomoMode(nextMode);
    setPomoRemainingSec(preset.durationSec);
  }, []);

  const handlePomoToggleRun = useCallback(() => {
    setPomoRunning((prev) => {
      if (prev) {
        pomoTargetEndMsRef.current = null;
        return false;
      }
      const preset =
        POMODORO_PRESETS.find((p) => p.id === pomoMode) ?? POMODORO_PRESETS[0];
      const baseSec = pomoRemainingSec > 0 ? pomoRemainingSec : preset.durationSec;
      setPomoRemainingSec(baseSec);
      pomoTargetEndMsRef.current = Date.now() + baseSec * 1000;
      return true;
    });
  }, [pomoMode, pomoRemainingSec]);

  const handlePomoReset = useCallback(() => {
    const preset =
      POMODORO_PRESETS.find((p) => p.id === pomoMode) ?? POMODORO_PRESETS[0];
    pomoTargetEndMsRef.current = null;
    setPomoRunning(false);
    setPomoRemainingSec(preset.durationSec);
  }, [pomoMode]);

  const handlePomoSkipNext = useCallback(() => {
    const preset =
      POMODORO_PRESETS.find((p) => p.id === pomoMode) ?? POMODORO_PRESETS[0];
    const nextMode: PomodoroModeId = preset.kind === 'focus' ? 'short5' : 'focus25';
    handlePomoSelectMode(nextMode);
  }, [pomoMode, handlePomoSelectMode]);

  // Dynamic step order: Class 12 gets Board Exam Window step; Droppers skip it cleanly
  const activeStepIds: QuizStepId[] = useMemo(() => {
    const base: QuizStepId[] = ['track', 'horizon', 'status'];
    if (answers.studentStatus === 1) {
      base.push('boardWindow');
    }
    base.push('stream', 'weakSubjects', 'studyBudget', 'format', 'mockAndStruggle', 'confirmedDates');
    return base;
  }, [answers.studentStatus]);

  const currentStepIndex = Math.max(0, activeStepIds.indexOf(currentStepId));

  // Subscribe to config
  useEffect(() => {
    const unsubscribe = subscribeRoadmapConfig(
      (newConfig) => {
        setConfig(newConfig);
        setConfigLoaded(true);
      },
      () => {
        setConfigLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Load existing student roadmap or draft
  useEffect(() => {
    let active = true;
    if (!authReady) return;

    if (!user) {
      setLoadingSaved(false);
      const draft = loadLocalQuizDraft();
      if (draft && active) {
        setAnswers((prev) => ({ ...prev, ...draft }));
      }
      return;
    }

    setLoadingSaved(true);
    loadMyRoadmap(user.uid)
      .then((docData) => {
        if (!active) return;
        if (docData && docData.a) {
          setSavedDoc(docData);
          const hydrated = hydrateQuizAnswers(docData.a, docData.p);
          setAnswers(hydrated);
          if (docData.d) {
            setStartDateIso(docData.d);
          }
          // Always remain on the entrance screen first so returning students see the shimmer button above and their 30-day PDF card below.
        } else {
          const draft = loadLocalQuizDraft();
          if (draft) {
            setAnswers((prev) => ({ ...prev, ...draft }));
          }
        }
      })
      .finally(() => {
        if (active) setLoadingSaved(false);
      });

    return () => {
      active = false;
    };
  }, [user, authReady]);

  const updateAnswer = useCallback(
    <K extends keyof RoadmapQuizAnswers>(key: K, val: RoadmapQuizAnswers[K]) => {
      setAnswers((prev) => {
        const updated: RoadmapQuizAnswers = { ...prev, [key]: val };
        if (key === 'studentStatus' && val === 2) {
          updated.boardExamStart = '';
          updated.boardExamEnd = '';
        }
        saveLocalQuizDraft(updated);
        return updated;
      });
    },
    []
  );

  const toggleWeakSubject = useCallback((sub: SubjectKey) => {
    setAnswers((prev) => {
      const existing = new Set<SubjectKey>(prev.weakSubjects ?? []);
      if (existing.has(sub)) {
        existing.delete(sub);
      } else {
        existing.add(sub);
      }
      const updated = { ...prev, weakSubjects: Array.from(existing) };
      saveLocalQuizDraft(updated);
      return updated;
    });
  }, []);

  const clearWeakSubjects = useCallback(() => {
    updateAnswer('weakSubjects', []);
  }, [updateAnswer]);

  const updateCustomExamDate = useCallback(
    (field: 'iatDate' | 'jeeMainS1' | 'jeeMainS2' | 'jeeAdvDate', val: string) => {
      setAnswers((prev) => {
        const updated: RoadmapQuizAnswers = {
          ...prev,
          customExamDates: {
            ...(prev.customExamDates ?? {}),
            [field]: val,
          },
        };
        saveLocalQuizDraft(updated);
        return updated;
      });
    },
    []
  );

  const seasonLabel = (config.seasonLabel || '2027').trim() || '2027';

  const expiryStatus = useMemo(
    () => getRoadmapExpiryStatus(savedDoc, nowMs),
    [savedDoc, nowMs]
  );

  const hasActiveSavedPdf = Boolean(savedDoc && savedDoc.a && expiryStatus?.isActive);

  // Full roadmap model computed when viewing the A4 result sheet OR when a 30-day saved PDF is active (used for direct download & checklist seeding)
  const activeSavedModel: RoadmapOutputModel | null = useMemo(() => {
    if (!hasActiveSavedPdf || !savedDoc) return null;
    try {
      const hydrated = hydrateQuizAnswers(savedDoc.a, savedDoc.p);
      const code = formatAnswersToCode(hydrated);
      const payload = encodeAnswersPayload(hydrated);
      const startIso = savedDoc.d || startDateIso;
      return generateRoadmap(2, code, startIso, config, payload, savedDoc.refId);
    } catch {
      return null;
    }
  }, [hasActiveSavedPdf, savedDoc, startDateIso, config]);

  const generatedModel: RoadmapOutputModel | null = useMemo(() => {
    if (step !== 'result') return null;
    const code = formatAnswersToCode(answers);
    const payload = encodeAnswersPayload(answers);
    return generateRoadmap(2, code, startDateIso, config, payload, savedDoc?.refId);
  }, [step, answers, startDateIso, config, savedDoc?.refId]);

  const handleGenerate = async () => {
    if (!user) {
      openAuthModal('signup', 'Sign in to generate and save your personalized roadmap.');
      return;
    }

    const code = formatAnswersToCode(answers);
    const payload = encodeAnswersPayload(answers);
    setStep('result');
    setCloudSaveStatus('saving');
    setCloudSaveError('');

    try {
      const res = await saveMyRoadmap({
        uid: user.uid,
        answersCode: code,
        startDateIso,
        payloadExtension: payload,
        seasonLabel,
        studentName: user.displayName,
        studentEmail: user.email,
      });
      if (res.ok && res.doc) {
        setCloudSaveStatus('saved');
        setSavedDoc(res.doc);
        clearLocalQuizDraft();
      } else {
        setCloudSaveStatus('error');
        setCloudSaveError(res.error || 'Failed to save to cloud');
      }
    } catch (err) {
      setCloudSaveStatus('error');
      setCloudSaveError(err instanceof Error ? err.message : 'Network error');
    }
  };

  const handleRetrySave = async () => {
    if (!user) {
      openAuthModal('signup', 'Sign in to save your roadmap.');
      return;
    }
    const code = formatAnswersToCode(answers);
    const payload = encodeAnswersPayload(answers);
    setCloudSaveStatus('saving');
    const res = await saveMyRoadmap({
      uid: user.uid,
      answersCode: code,
      startDateIso,
      payloadExtension: payload,
      seasonLabel,
      studentName: user.displayName,
      studentEmail: user.email,
    });
    if (res.ok && res.doc) {
      setCloudSaveStatus('saved');
      setSavedDoc(res.doc);
      setCloudSaveError('');
    } else {
      setCloudSaveStatus('error');
      setCloudSaveError(res.error || 'Failed to save');
    }
  };

  const handleStartQuiz = () => {
    setVerifyEmailNotice(false);
    if (!user) {
      openAuthModal('signup', 'Sign in with Google or Email to generate your roadmap.');
      return;
    }
    if (!user.emailVerified) {
      setVerifyEmailNotice(true);
      return;
    }
    setCurrentStepId('track');
    setStep('quiz');
  };

  const handleRetakeConfirmed = () => {
    setConfirmRetakeModalOpen(false);
    clearLocalQuizDraft();
    setAnswers(DEFAULT_QUIZ_ANSWERS);
    setCurrentStepId('track');
    setStep('quiz');
  };

  const handleDownloadPdf = async (overrideModel?: RoadmapOutputModel | null) => {
    const targetModel = overrideModel ?? generatedModel ?? activeSavedModel;
    if (!targetModel || pdfGenerating) return;
    setPdfGenerating(true);
    setPdfError(null);
    try {
      await downloadRoadmapPdf({
        model: targetModel,
        studentName: user?.displayName || 'Student',
        studentEmail: user?.email || undefined,
      });
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Unable to generate PDF download. Please use Print / Save PDF.'
      );
    } finally {
      setPdfGenerating(false);
    }
  };

  if (configLoaded && !config.enabled && !isAdmin) {
    return (
      <div className="min-h-screen rank-predictor-aurora-silk-bg text-[#0F171E] py-14 px-4 sm:px-6 flex items-start justify-center">
        <div className="max-w-xl w-full text-center bg-white/95 backdrop-blur-md p-8 sm:p-10 rounded-2xl border border-slate-200/80 shadow-[0_16px_40px_-24px_rgba(15,23,42,0.2)]">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F171E] mb-2">
            Not Available Yet
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed mb-6">
            The IAT {seasonLabel} Personalized Roadmap Generator is currently being updated for the upcoming cycle. Please check back soon or explore our active tools below.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigatePage('counselling')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0F171E] hover:bg-[#1E293B] text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              Back to Counselling
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('rank-predictor')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F171E] font-semibold text-xs transition-colors border border-slate-200 cursor-pointer"
            >
              Open Rank Predictor
            </button>
          </div>
        </div>
      </div>
    );
  }

  const weakSubjectsList = answers.weakSubjects ?? [];
  const subLabelMap: Record<SubjectKey, string> = {
    physics: 'Physics',
    chemistry: 'Chemistry',
    maths: 'Mathematics',
    biology: 'Biology',
  };

  const trackLabel =
    answers.examTrack === 1
      ? 'IAT Only'
      : answers.examTrack === 2
        ? 'IAT + JEE Main'
        : answers.examTrack === 3
          ? 'IAT + JEE Main + JEE Advanced'
          : 'IAT + NEET (Legacy)';

  const activeStepBreadcrumb =
    step === 'intro'
      ? 'Home'
      : step === 'quiz'
        ? 'Quiz'
        : step === 'review'
          ? 'Review'
          : step === 'result'
            ? 'Saved Roadmap PDF'
            : step === 'countdown'
              ? 'Exam Countdown'
              : step === 'checklist'
                ? 'Daily Checklist'
                : 'Focus Timer';

  const savedTrackLabel = useMemo(() => {
    if (!savedDoc?.a) return trackLabel;
    const code = savedDoc.a[0];
    if (code === '1') return 'IAT Only';
    if (code === '2') return 'IAT + JEE Main';
    if (code === '3') return 'IAT + JEE Main + JEE Advanced';
    return 'IAT + NEET (Legacy)';
  }, [savedDoc, trackLabel]);

  const primaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'roadmap-tools',
      label: 'Roadmap Studio',
      items: [
        {
          id: 'roadmap-home',
          label: 'Roadmap Home',
          shortLabel: 'Home',
          icon: Home,
          active: step === 'intro',
          onClick: () => setStep('intro'),
        },
        {
          id: 'roadmap-quiz',
          label: hasActiveSavedPdf ? 'Retake Quiz' : 'Start Quiz',
          shortLabel: 'Quiz',
          icon: PlayCircle,
          active: step === 'quiz' || step === 'review',
          onClick: handleStartQuiz,
        },
        {
          id: 'roadmap-saved-pdf',
          label: 'Saved Roadmap PDF',
          shortLabel: 'PDF',
          icon: FileText,
          variant: hasActiveSavedPdf ? 'obsidian-spark' : 'default',
          active: step === 'result',
          disabled: !hasActiveSavedPdf,
          statusText:
            hasActiveSavedPdf && expiryStatus
              ? `${Math.max(1, expiryStatus.remainingDays)}d left`
              : undefined,
          statusTone: 'success',
          hint: hasActiveSavedPdf
            ? `Available · ${expiryStatus?.countdownLabel ?? ''}`
            : 'Complete quiz to unlock for 30 days',
          onClick: () => {
            if (hasActiveSavedPdf && savedDoc) {
              setAnswers(hydrateQuizAnswers(savedDoc.a, savedDoc.p));
              if (savedDoc.d) setStartDateIso(savedDoc.d);
              setStep('result');
            }
          },
        },
      ],
    },
    {
      id: 'study-companions',
      label: 'Study Companions',
      items: [
        {
          id: 'roadmap-countdown',
          label: 'Exam Countdown',
          shortLabel: 'Dates',
          icon: CalendarClock,
          active: step === 'countdown',
          onClick: () => setStep('countdown'),
        },
        {
          id: 'roadmap-checklist',
          label: 'Daily Checklist',
          shortLabel: 'Tasks',
          icon: CheckSquare,
          active: step === 'checklist',
          onClick: () => setStep('checklist'),
        },
        {
          id: 'roadmap-timer',
          label: 'Focus Timer',
          shortLabel: 'Timer',
          icon: Timer,
          active: step === 'timer',
          statusText: pomoRunning ? formatClock(pomoRemainingSec) : undefined,
          statusTone: 'neutral',
          hint: pomoRunning
            ? `Running · ${formatClock(pomoRemainingSec)} remaining`
            : 'Built-in Pomodoro focus timer',
          onClick: () => setStep('timer'),
        },
      ],
    },
  ];

  const secondaryGroups: WorkspaceNavGroup[] = [
    {
      id: 'other-tools',
      label: 'Portal Tools',
      items: [
        {
          id: 'nav-counselling',
          label: 'Counselling Help',
          shortLabel: 'Help',
          icon: HeartHandshake,
          onClick: () => onNavigatePage('counselling'),
        },
        {
          id: 'nav-rank-predictor',
          label: 'Rank Predictor',
          shortLabel: 'Rank',
          icon: TrendingUp,
          onClick: () => onNavigatePage('rank-predictor'),
        },
        {
          id: 'nav-college-decider',
          label: 'College Decider',
          shortLabel: 'Colleges',
          icon: GraduationCap,
          onClick: () => onNavigatePage('college-decider'),
        },
      ],
    },
  ];

  const mobileTabs = (
    <nav aria-label="Roadmap generator sections" className="grid grid-cols-4 gap-1.5">
      {(
        [
          { id: 'intro', label: 'Home' },
          { id: 'countdown', label: 'Dates' },
          { id: 'checklist', label: 'Tasks' },
          { id: 'timer', label: pomoRunning ? formatClock(pomoRemainingSec) : 'Timer' },
        ] as { id: StepState; label: string }[]
      ).map((tab) => {
        const active = step === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={active}
            onClick={() => setStep(tab.id)}
            className={`min-h-[42px] px-2 py-1.5 rounded-full text-[13px] font-semibold leading-tight transition-colors cursor-pointer truncate ${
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
      pageTitle="Roadmap Generator"
      breadcrumbs={['IATX Edge', 'Roadmap Generator', activeStepBreadcrumb]}
      primaryGroups={primaryGroups}
      secondaryGroups={secondaryGroups}
      mobileTabs={mobileTabs}
      sidebarSubtitle="Roadmap Generator"
      contentMaxWidthClass={step === 'result' ? 'max-w-[1040px]' : 'max-w-[960px]'}
      workspaceTheme="rank-predictor-aurora-silk"
      desktopTopAction={
        <button
          type="button"
          onClick={() => onNavigatePage('counselling')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-white border border-[#CBD5E1] hover:border-[#0F171E] text-[13.5px] font-semibold text-[#0F171E] transition-colors cursor-pointer"
        >
          <Compass className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span>Counselling Hub</span>
        </button>
      }
      sidebarFooter={
        <div className="space-y-1.5">
          <p className="text-[12.5px] font-semibold text-[#0F171E]">
            IAT / IAT + JEE Planner
          </p>
          <p className="text-[11.5px] text-[#475569] leading-snug">
            Saved PDFs stay available for 30 days on this page.
          </p>
        </div>
      }
      drawerFooter={
        <p className="text-[13px] text-[#475569] leading-snug">
          IAT / IAT + JEE Roadmap Studio · Saved PDFs expire after 30 days.
        </p>
      }
    >
      <div className="text-zinc-900 font-sans pb-10">
        {!config.enabled && isAdmin && (
          <div className="mb-5 rounded-xl bg-amber-400/90 text-zinc-950 px-4 py-2.5 text-xs font-bold text-center tracking-tight shadow-xs flex items-center justify-center gap-2">
            <span>Admin Preview Mode:</span>
            <span className="font-medium">
              This feature is currently <strong>OFF</strong> for students. You are viewing it as administrator.
            </span>
          </div>
        )}

      {/* =================================================================== */}
      {/* SCREEN 1: ENTRANCE (WHITE-BLUE SHIMMER BUTTON + 30-DAY PDF BELOW)   */}
      {/* =================================================================== */}
      {step === 'intro' && (
        <div className="space-y-6">
          {/* Primary Entrance Card with Moving White-Blue Shimmer CTA */}
          <div className="bg-white rounded-3xl border border-slate-200/80 px-6 py-10 sm:px-10 sm:py-14 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.18)] text-center">
            <div className="max-w-2xl mx-auto space-y-4">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                IAT &amp; IAT + JEE Roadmap Studio · {seasonLabel}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-[-0.025em] text-[#0F171E] leading-[1.1] [text-wrap:balance]">
                Build Your Personalized Study Roadmap
              </h1>
              <p className="text-sm sm:text-[15.5px] text-[#475569] leading-relaxed max-w-[56ch] mx-auto">
                Answer a quick adaptive questionnaire covering your exam track, weak subjects, daily rhythm, and optional board dates to generate your custom A4 planner and downloadable vector PDF.
              </p>
            </div>

            {verifyEmailNotice && (
              <div
                role="alert"
                className="mt-6 max-w-xl mx-auto rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-start gap-2.5 text-left text-xs text-amber-950"
              >
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Please verify your email address (check your inbox for the verification link) before generating and saving your roadmap.
                </span>
              </div>
            )}

            <div className="mt-8 flex flex-col items-center justify-center gap-3">
              <div className="roadmap-shimmer-shell w-full sm:w-auto">
                <button
                  type="button"
                  disabled={loadingSaved}
                  onClick={handleStartQuiz}
                  className="btn-roadmap-shimmer w-full sm:w-auto min-w-[290px] sm:min-w-[330px] px-9 py-4 text-[15px] sm:text-base font-bold tracking-[-0.01em] inline-flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                >
                  {loadingSaved ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-[#1D4ED8]" aria-hidden="true" />
                      <span>Checking Your Roadmap...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {hasActiveSavedPdf
                          ? 'Retake Roadmap Quiz'
                          : 'Start Roadmap Generator Quiz'}
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-[#64748B]">
                Takes ~2 minutes · Free IAT, IAT + JEE Main &amp; JEE Advanced planner
              </p>
            </div>
          </div>

          {/* 30-Day Available Roadmap PDF Card — Shown Directly BELOW the Entrance Button Section Only While Valid (<= 30 Days) */}
          {hasActiveSavedPdf && savedDoc && expiryStatus && (
            <div className="bg-white rounded-2xl border border-blue-200/90 p-5 sm:p-6 shadow-[0_14px_34px_-22px_rgba(37,99,235,0.28)]">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-semibold text-[#1D4ED8] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Your Roadmap PDF Is Ready</span>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {expiryStatus.countdownLabel}
                    </span>
                  </div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#0F171E] tracking-tight">
                    {savedTrackLabel} Study Roadmap
                  </h2>
                  <p className="text-xs text-[#64748B] font-mono tabular-nums">
                    Ref: {savedDoc.refId ? savedDoc.refId : `Legacy #${savedDoc.a}`} · Start: {savedDoc.d || 'Current cycle'}
                    {typeof savedDoc.ed === 'number' && savedDoc.ed > 0 ? ` · Edit #${savedDoc.ed}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={pdfGenerating || !activeSavedModel}
                    onClick={() => handleDownloadPdf(activeSavedModel)}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F171E] hover:bg-[#1E293B] disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors shadow-xs cursor-pointer"
                  >
                    {pdfGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        <span>Preparing PDF...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Download PDF</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAnswers(hydrateQuizAnswers(savedDoc.a, savedDoc.p));
                      if (savedDoc.d) setStartDateIso(savedDoc.d);
                      setStep('result');
                    }}
                    className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    View Full Sheet
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmRetakeModalOpen(true)}
                    className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-[#475569] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Retake
                  </button>
                </div>
              </div>

              {/* 30-day availability window progress */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px] text-[#64748B]">
                  <span>30-day download availability window</span>
                  <span className="font-mono tabular-nums font-medium text-[#334155]">
                    {expiryStatus.progressPercent}% elapsed · Auto-hides after 30 days
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2563EB] to-[#60A5FA] rounded-full transition-[width] duration-300"
                    style={{ width: `${Math.max(2, 100 - expiryStatus.progressPercent)}%` }}
                  />
                </div>
              </div>

              {pdfError && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 flex items-start gap-2 text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pdfError}</span>
                </div>
              )}
            </div>
          )}

          {/* Compact Live Exam Countdown Strip */}
          <ExamCountdownStrip
            examDates={config.examDates}
            customDates={answers.customExamDates}
            seasonLabel={seasonLabel}
          />

          {/* Quick Companion Shortcuts + Existing 3 Pillar Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setStep('checklist')}
              className="text-left bg-white hover:bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#0F171E]">
                  Daily Study Checklist
                </h3>
                <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#1D4ED8] transition-colors" aria-hidden="true" />
              </div>
              <p className="text-xs text-[#475569] leading-relaxed mt-1.5">
                Track daily PCMB tasks, check off study blocks, and keep your daily streak going.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStep('timer')}
              className="text-left bg-white hover:bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#0F171E]">
                  Focus Timer (Pomodoro)
                </h3>
                <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#1D4ED8] transition-colors" aria-hidden="true" />
              </div>
              <p className="text-xs text-[#475569] leading-relaxed mt-1.5">
                Run 25m or 50m study sprints with breaks and a gentle audio chime—keeps ticking across tabs.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStep('countdown')}
              className="text-left bg-white hover:bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.18)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#0F171E]">
                  Live Exam Countdown
                </h3>
                <ArrowRight className="w-4 h-4 text-[#64748B] group-hover:text-[#1D4ED8] transition-colors" aria-hidden="true" />
              </div>
              <p className="text-xs text-[#475569] leading-relaxed mt-1.5">
                Second-by-second countdowns for IAT {seasonLabel}, JEE Main Sessions 1 &amp; 2, and JEE Advanced.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* COMPANION TOOL PANELS                                               */}
      {/* =================================================================== */}
      {step === 'countdown' && (
        <ExamCountdownPanel
          examDates={config.examDates}
          customDates={answers.customExamDates}
          seasonLabel={seasonLabel}
          contentVersionLabel={config.contentVersionLabel}
        />
      )}

      {step === 'checklist' && (
        <DailyChecklistPanel
          storageScope={storageScope}
          activeRoadmapModel={activeSavedModel}
        />
      )}

      {step === 'timer' && (
        <PomodoroTimerPanel
          mode={pomoMode}
          remainingSec={pomoRemainingSec}
          running={pomoRunning}
          completedToday={pomoCompletedToday}
          soundEnabled={pomoSoundEnabled}
          onSelectMode={handlePomoSelectMode}
          onToggleRun={handlePomoToggleRun}
          onReset={handlePomoReset}
          onSkipNext={handlePomoSkipNext}
          onToggleSound={() => setPomoSoundEnabled((prev) => !prev)}
        />
      )}

      {/* =================================================================== */}
      {/* SCREEN 2: ADAPTIVE QUESTIONNAIRE */}
      {/* =================================================================== */}
      {step === 'quiz' && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          <div className="mb-6">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-600 mb-2">
              <span>Step {currentStepIndex + 1} of {activeStepIds.length}</span>
              <span className="font-mono text-zinc-400">
                {Math.round(((currentStepIndex + 1) / activeStepIds.length) * 100)}% Complete
              </span>
            </div>
            <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-zinc-900 transition-all duration-200 ease-out"
                style={{ width: `${((currentStepIndex + 1) / activeStepIds.length) * 100}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 shadow-sm mb-6">
            {/* TRACK SELECTION (STRICTLY 3 TRACKS) */}
            {currentStepId === 'track' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Target Track
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which exam track are you preparing for?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Each track drives a distinct subject-hour allocation model and pacing tone.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 1 as ExamTrackCode,
                      title: 'IAT Only (IISER Aptitude Test)',
                      desc: 'Equal 4-subject weightage (Physics, Chemistry, Maths, Biology) all the way through—no JEE pacing drills.',
                    },
                    {
                      val: 2 as ExamTrackCode,
                      title: 'IAT + JEE Main',
                      desc: 'Strong PCM depth aligned with JEE Main Sessions 1 & 2, paired with steady Biology continuity.',
                    },
                    {
                      val: 3 as ExamTrackCode,
                      title: 'IAT + JEE Advanced',
                      desc: 'Deep multi-concept PCM volume for JEE Advanced with Biology scoped as a compact 4–6h/wk maintenance block until Advanced concludes.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('examTrack', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] cursor-pointer ${
                        answers.examTrack === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.examTrack === opt.val ? 'border-zinc-900 bg-zinc-900' : 'border-zinc-300'
                        }`}
                      >
                        {answers.examTrack === opt.val && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{opt.title}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* HORIZON */}
            {currentStepId === 'horizon' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Preparation Horizon
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How long should your roadmap run?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Automatically trims to your actual IAT date if fewer weeks remain.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 3 as PlanLengthMonths, title: '3 Months (~13 Weeks)', desc: 'Fast-paced completion, high mock density, and rapid revision.' },
                    { val: 4 as PlanLengthMonths, title: '4 Months (~17 Weeks · Recommended)', desc: 'Balanced theory consolidation, multi-chapter sets, and full mock sprint.' },
                    { val: 5 as PlanLengthMonths, title: '5 Months (~21 Weeks)', desc: 'Comprehensive ground-up syllabus progression with ample revision buffer.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('planLengthMonths', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 cursor-pointer ${
                        answers.planLengthMonths === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.planLengthMonths === opt.val ? 'border-zinc-900 bg-zinc-900' : 'border-zinc-300'
                        }`}
                      >
                        {answers.planLengthMonths === opt.val && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{opt.title}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ACADEMIC STATUS */}
            {currentStepId === 'status' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Academic Status
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Are you appearing for Class 12 Boards in {seasonLabel} or a Dropper?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Class 12 students get an optional Board Exam Date Window step so weekly schedules apply a one-time -1h trim held flat across board weeks instead of clashing with school exams.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as StudentStatusCode, title: `Class 12 Student (${seasonLabel} Boards)`, desc: 'Includes optional Board Exam window configuration in the next step.' },
                    { val: 2 as StudentStatusCode, title: 'Dropper / Gap Year', desc: 'Full-time entrance track without school board conflicts.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('studentStatus', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 cursor-pointer ${
                        answers.studentStatus === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.studentStatus === opt.val ? 'border-zinc-900 bg-zinc-900' : 'border-zinc-300'
                        }`}
                      >
                        {answers.studentStatus === opt.val && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{opt.title}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* CLASS 12 BOARD EXAM WINDOW */}
            {currentStepId === 'boardWindow' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Class 12 Schedule Protection (Optional)
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Do you know your Board Exam date window?
                </h2>
                <p className="text-xs text-zinc-500 mb-3">
                  When entered (or synced to the cycle default
                  {config.examDates.defaultBoardStart && config.examDates.defaultBoardEnd
                    ? ` ${formatReadableDateRange(config.examDates.defaultBoardStart, config.examDates.defaultBoardEnd)}`
                    : ''}
                  ), daily entrance hours apply a single -1h/day trim (min 4h) upon entering boards, hold steady through the window, and resume +1h/wk afterward.
                </p>
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11.5px] text-amber-950 mb-5">
                  <strong>Pacing Note:</strong> Even after a -1h trim, 8–9h+/day alongside active board exams is heavy—treat this as an upper ceiling, not a minimum floor, and scale down further on exam days or when fatigued.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label htmlFor="board-start-input" className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Board Window Start Date
                    </label>
                    <input
                      id="board-start-input"
                      type="date"
                      value={answers.boardExamStart || ''}
                      onChange={(e) => updateAnswer('boardExamStart', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-xs text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="board-end-input" className="block text-xs font-bold text-zinc-700 mb-1.5">
                      Board Window End Date
                    </label>
                    <input
                      id="board-end-input"
                      type="date"
                      value={answers.boardExamEnd || ''}
                      min={answers.boardExamStart || undefined}
                      onChange={(e) => updateAnswer('boardExamEnd', e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 text-xs text-zinc-900 bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    />
                  </div>
                </div>

                {(answers.boardExamStart || answers.boardExamEnd) && (
                  <button
                    type="button"
                    onClick={() => {
                      updateAnswer('boardExamStart', '');
                      updateAnswer('boardExamEnd', '');
                    }}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 underline cursor-pointer"
                  >
                    Clear board dates / skip this step
                  </button>
                )}
              </div>
            )}

            {/* STREAM BACKGROUND */}
            {currentStepId === 'stream' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Subject Background
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which subjects did you study in Class 11 &amp; 12?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Determines foundational bridge notes for Biology (if PCM) or Mathematics (if PCB).
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as SubjectsStudiedCode, title: 'PCM (Physics, Chemistry, Maths)', desc: 'Includes introductory Class 11 NCERT Biology guidance for IAT.' },
                    { val: 2 as SubjectsStudiedCode, title: 'PCB (Physics, Chemistry, Biology)', desc: 'Includes accessible high-yield IAT Maths foundation units.' },
                    { val: 3 as SubjectsStudiedCode, title: 'PCMB (All 4 Subjects)', desc: 'Full background across all 4 IAT sections.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('subjectsStudied', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 cursor-pointer ${
                        answers.subjectsStudied === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.subjectsStudied === opt.val ? 'border-zinc-900 bg-zinc-900' : 'border-zinc-300'
                        }`}
                      >
                        {answers.subjectsStudied === opt.val && <div className="w-2 h-2 rounded-full bg-white" />}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{opt.title}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MULTI-SELECT WEAK SUBJECTS (REPLACES Q5-Q8) */}
            {currentStepId === 'weakSubjects' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Weak Subject Priority
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which subject(s) need extra weekly hours?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Select one or more weaker subjects—the subject-hour table and study narrative will shift weekly hours directly to match your choices.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                  {(
                    [
                      { key: 'physics' as SubjectKey, label: 'Physics', tint: 'border-blue-600 bg-blue-50/70' },
                      { key: 'chemistry' as SubjectKey, label: 'Chemistry', tint: 'border-emerald-600 bg-emerald-50/70' },
                      { key: 'maths' as SubjectKey, label: 'Mathematics', tint: 'border-violet-600 bg-violet-50/70' },
                      { key: 'biology' as SubjectKey, label: 'Biology', tint: 'border-amber-600 bg-amber-50/70' },
                    ]
                  ).map((item) => {
                    const checked = weakSubjectsList.includes(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleWeakSubject(item.key)}
                        className={`p-4 rounded-xl border-2 text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          checked ? item.tint : 'border-zinc-200 hover:border-zinc-300 bg-white'
                        }`}
                      >
                        <span className="text-sm font-bold text-zinc-900">{item.label}</span>
                        <span
                          className={`w-5 h-5 rounded flex items-center justify-center border-2 ${
                            checked ? 'bg-zinc-900 border-zinc-900 text-white' : 'border-zinc-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={clearWeakSubjects}
                  className={`w-full p-3.5 rounded-xl border-2 text-left flex items-center justify-between transition-all cursor-pointer ${
                    weakSubjectsList.length === 0
                      ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-bold'
                      : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                  }`}
                >
                  <span className="text-sm">None / Fairly Even Across All Subjects</span>
                  <span
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                      weakSubjectsList.length === 0 ? 'border-zinc-900 bg-zinc-900' : 'border-zinc-300'
                    }`}
                  >
                    {weakSubjectsList.length === 0 && <div className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                </button>
              </div>
            )}

            {/* STUDY BUDGET: CURRENT HOURS, TARGET HOURS & STUDY DAYS PER WEEK */}
            {currentStepId === 'studyBudget' && (
              <div className="space-y-6">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Study Time &amp; Weekly Days
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-1">
                    Set your daily study hours &amp; weekly rhythm
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Focused self-study hours outside school or coaching lectures.
                  </p>
                </div>

                <div>
                  <div className="text-xs font-bold text-zinc-800 mb-2">
                    1. Current daily self-study hours:{' '}
                    <span className="font-mono text-zinc-950">{answers.currentDailyHours ?? 5} hrs/day</span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[2, 3, 4, 5, 6, 7, 8, 9, 10].map((hr) => {
                      const active = (answers.currentDailyHours ?? 5) === hr;
                      return (
                        <button
                          key={hr}
                          type="button"
                          onClick={() => updateAnswer('currentDailyHours', hr)}
                          className={`py-2 px-1 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-200 hover:border-zinc-400 bg-white text-zinc-800'
                          }`}
                        >
                          {hr}h
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-zinc-800 mb-2">
                    2. Target daily self-study hours:{' '}
                    <span className="font-mono text-zinc-950">
                      {(answers.targetDailyHours ?? 10) === 11
                        ? '11h/day (Intensive)'
                        : `${answers.targetDailyHours ?? 10} hrs/day`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { hr: 8, label: '8h' },
                      { hr: 9, label: '9h' },
                      { hr: 10, label: '10h (Rec)' },
                      { hr: 11, label: '11h (Intensive)' },
                    ].map(({ hr, label }) => {
                      const active = (answers.targetDailyHours ?? 10) === hr;
                      return (
                        <button
                          key={hr}
                          type="button"
                          onClick={() => updateAnswer('targetDailyHours', hr)}
                          className={`py-2.5 px-2 rounded-lg border text-xs font-bold transition-all cursor-pointer min-h-[44px] ${
                            active
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-200 hover:border-zinc-400 bg-white text-zinc-800'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1.5">
                    Focused options (8h–11h) support full-syllabus IAT cycles; lower starting hours ramp smoothly at +1h/wk.
                  </p>
                  {(answers.targetDailyHours ?? 10) < 8 && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1.5">
                      Saved profile target ({answers.targetDailyHours}h/day) is preserved unless you choose one of the updated options above.
                    </p>
                  )}
                </div>

                <div>
                  <div className="text-xs font-bold text-zinc-800 mb-2">
                    3. How many days per week can you realistically study? (Default: 6 days + rest)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {([5, 6, 7] as StudyDaysPerWeek[]).map((days) => {
                      const active = (answers.studyDaysPerWeek ?? 6) === days;
                      return (
                        <button
                          key={days}
                          type="button"
                          onClick={() => {
                            updateAnswer('studyDaysPerWeek', days);
                            if (days === 7) updateAnswer('restDay', 1);
                            else if (answers.restDay === 1) updateAnswer('restDay', 2);
                          }}
                          className={`py-2.5 px-3 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-200 hover:border-zinc-400 bg-white text-zinc-800'
                          }`}
                        >
                          {days} Days / Wk
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(answers.studyDaysPerWeek ?? 6) === 6 && (
                  <div>
                    <div className="text-xs font-bold text-zinc-800 mb-2">Preferred Rest / Catch-Up Buffer Day</div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { val: 2 as RestDayCode, label: 'Sunday (Default)' },
                        { val: 3 as RestDayCode, label: 'Saturday' },
                      ].map((rd) => (
                        <button
                          key={rd.val}
                          type="button"
                          onClick={() => updateAnswer('restDay', rd.val)}
                          className={`py-2 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                            answers.restDay === rd.val
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-200 bg-white text-zinc-800'
                          }`}
                        >
                          {rd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PREFERRED DAILY FORMAT */}
            {currentStepId === 'format' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Daily Structure
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which daily study format do you prefer?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Your exact choice builds the daily Week 1 &amp; Week 2 tables in your roadmap.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 'two-per-day' as DailyFormatId,
                      title: '2 Subjects / Day — Alternating Pairs (Recommended)',
                      desc: 'Two focused blocks per day across rotating pairs so chapters and problem sets finish smoothly.',
                    },
                    {
                      val: 'two-plus-recall' as DailyFormatId,
                      title: '2 Main Subjects + 1 Quick Recall Block',
                      desc: 'Two deep blocks plus a dedicated 45–60 min daily slot for Biology NCERT or Organic reactions.',
                    },
                    {
                      val: 'all-four' as DailyFormatId,
                      title: 'All 4 Subjects Every Day',
                      desc: 'Touch Physics, Chemistry, Maths, and Biology every active day in compact daily sprints.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('preferredFormat', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 cursor-pointer ${
                        (answers.preferredFormat ?? 'two-per-day') === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          (answers.preferredFormat ?? 'two-per-day') === opt.val
                            ? 'border-zinc-900 bg-zinc-900'
                            : 'border-zinc-300'
                        }`}
                      >
                        {(answers.preferredFormat ?? 'two-per-day') === opt.val && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-zinc-900">{opt.title}</div>
                        <div className="text-xs text-zinc-500 mt-0.5">{opt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MOCK EXPERIENCE & STRUGGLE */}
            {currentStepId === 'mockAndStruggle' && (
              <div className="space-y-6">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Testing &amp; Execution Focus
                  </span>
                  <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-1">
                    Mock test history &amp; primary prep bottleneck
                  </h2>
                </div>

                <div>
                  <div className="text-xs font-bold text-zinc-800 mb-2">1. Full-syllabus mock tests completed so far</div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { val: 1 as MockExpCode, label: 'None yet (0)' },
                      { val: 2 as MockExpCode, label: 'A few (1–5)' },
                      { val: 3 as MockExpCode, label: 'Regular (6+)' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => updateAnswer('mockExperience', opt.val)}
                        className={`py-2.5 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer ${
                          answers.mockExperience === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-bold text-zinc-800 mb-2">2. Single biggest struggle right now</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { val: 1 as StruggleCode, label: 'Conceptual Clarity' },
                      { val: 2 as StruggleCode, label: 'Speed & Time Pacing' },
                      { val: 3 as StruggleCode, label: 'Accuracy / Negative Marks' },
                      { val: 4 as StruggleCode, label: 'Daily Consistency' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => updateAnswer('biggestStruggle', opt.val)}
                        className={`p-3 rounded-xl border-2 text-left text-xs font-bold cursor-pointer ${
                          answers.biggestStruggle === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CONFIRMED EXAM DATES (OPTIONAL OVERRIDES) */}
            {currentStepId === 'confirmedDates' && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Confirmed Exam Dates (Optional)
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Use your confirmed exam dates?
                </h2>
                <p className="text-xs text-zinc-500 mb-5">
                  Leave blank to use default cycle dates ({formatReadableDate(config.examDates.iatDate)} for IAT). If you already know an official date, enter it below to anchor your timeline graphic.
                </p>

                <div className="space-y-4 text-xs">
                  {(answers.examTrack === 2 || answers.examTrack === 3) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="custom-jm1" className="block font-bold text-zinc-700 mb-1">
                          JEE Main Session 1
                        </label>
                        <input
                          id="custom-jm1"
                          type="date"
                          value={answers.customExamDates?.jeeMainS1 || ''}
                          onChange={(e) => updateCustomExamDate('jeeMainS1', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-zinc-900 bg-white"
                        />
                        <span className="text-[11px] text-zinc-400 mt-0.5 block">
                          Default: {formatReadableDate(config.examDates.jeeMainS1Start)}
                        </span>
                      </div>
                      <div>
                        <label htmlFor="custom-jm2" className="block font-bold text-zinc-700 mb-1">
                          JEE Main Session 2
                        </label>
                        <input
                          id="custom-jm2"
                          type="date"
                          value={answers.customExamDates?.jeeMainS2 || ''}
                          onChange={(e) => updateCustomExamDate('jeeMainS2', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-zinc-900 bg-white"
                        />
                        <span className="text-[11px] text-zinc-400 mt-0.5 block">
                          Default: {formatReadableDate(config.examDates.jeeMainS2Start)}
                        </span>
                      </div>
                    </div>
                  )}

                  {answers.examTrack === 3 && (
                    <div>
                      <label htmlFor="custom-jadv" className="block font-bold text-zinc-700 mb-1">
                        JEE Advanced Date
                      </label>
                      <input
                        id="custom-jadv"
                        type="date"
                        value={answers.customExamDates?.jeeAdvDate || ''}
                        onChange={(e) => updateCustomExamDate('jeeAdvDate', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-zinc-900 bg-white"
                      />
                      <span className="text-[11px] text-zinc-400 mt-0.5 block">
                        Default: {formatReadableDate(config.examDates.jeeAdvDate)}
                      </span>
                    </div>
                  )}

                  <div>
                    <label htmlFor="custom-iat" className="block font-bold text-zinc-700 mb-1">
                      IAT Exam Date
                    </label>
                    <input
                      id="custom-iat"
                      type="date"
                      value={answers.customExamDates?.iatDate || ''}
                      onChange={(e) => updateCustomExamDate('iatDate', e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-zinc-300 text-zinc-900 bg-white"
                    />
                    <span className="text-[11px] text-zinc-400 mt-0.5 block">
                      Default: {formatReadableDate(config.examDates.iatDate)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                if (currentStepIndex > 0) {
                  setCurrentStepId(activeStepIds[currentStepIndex - 1]);
                } else {
                  setStep('intro');
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 font-semibold text-xs border border-zinc-200 transition-colors cursor-pointer min-h-[44px]"
            >
              ← Back
            </button>

            {currentStepIndex < activeStepIds.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStepId(activeStepIds[currentStepIndex + 1])}
                className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-xs transition-colors cursor-pointer min-h-[44px] shadow-sm"
              >
                Next Step →
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep('review')}
                className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-extrabold text-xs transition-colors cursor-pointer min-h-[44px] shadow-sm"
              >
                Review My Answers →
              </button>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SCREEN 3: REVIEW ANSWERS */}
      {/* =================================================================== */}
      {step === 'review' && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          <div className="text-center mb-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Confirm Your Inputs
            </span>
            <h2 className="text-2xl font-black text-zinc-950 mt-1">
              Review Your Roadmap Profile
            </h2>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm mb-6 space-y-2.5">
            {[
              { stepId: 'track' as QuizStepId, label: 'Exam Track', val: trackLabel },
              { stepId: 'horizon' as QuizStepId, label: 'Plan Horizon', val: `${answers.planLengthMonths} Months` },
              {
                stepId: 'status' as QuizStepId,
                label: 'Academic Status',
                val: answers.studentStatus === 1 ? 'Class 12 Student' : 'Dropper / Gap Year',
              },
              ...(answers.studentStatus === 1
                ? [
                    {
                      stepId: 'boardWindow' as QuizStepId,
                      label: 'Board Exam Window',
                      val:
                        answers.boardExamStart && answers.boardExamEnd
                          ? `Custom: ${answers.boardExamStart} to ${answers.boardExamEnd}`
                          : config.examDates.defaultBoardStart && config.examDates.defaultBoardEnd
                            ? `Cycle Default (${formatReadableDateRange(config.examDates.defaultBoardStart, config.examDates.defaultBoardEnd)})`
                            : 'Not set (Skipped)',
                    },
                  ]
                : []),
              {
                stepId: 'stream' as QuizStepId,
                label: 'Stream Background',
                val: answers.subjectsStudied === 1 ? 'PCM' : answers.subjectsStudied === 2 ? 'PCB' : 'PCMB',
              },
              {
                stepId: 'weakSubjects' as QuizStepId,
                label: 'Weak Subject(s)',
                val:
                  weakSubjectsList.length > 0
                    ? weakSubjectsList.map((s) => subLabelMap[s]).join(', ')
                    : 'None / Fairly Even',
              },
              {
                stepId: 'studyBudget' as QuizStepId,
                label: 'Hours & Weekly Rhythm',
                val: `${answers.currentDailyHours ?? 5}h → ${(answers.targetDailyHours ?? 10) === 11 ? '11h (Intensive)' : `${answers.targetDailyHours ?? 10}h/day`} · ${answers.studyDaysPerWeek ?? 6} days/wk`,
              },
              {
                stepId: 'format' as QuizStepId,
                label: 'Preferred Daily Format',
                val:
                  answers.preferredFormat === 'two-plus-recall'
                    ? '2 Main + 1 Recall Block'
                    : answers.preferredFormat === 'all-four'
                      ? 'All 4 Subjects Daily'
                      : '2 Subjects / Day (Alternating)',
              },
              {
                stepId: 'mockAndStruggle' as QuizStepId,
                label: 'Mocks & Main Struggle',
                val: `${answers.mockExperience === 1 ? '0 mocks' : answers.mockExperience === 2 ? '1–5 mocks' : '6+ mocks'} · Focus: ${
                  answers.biggestStruggle === 1
                    ? 'Concepts'
                    : answers.biggestStruggle === 2
                      ? 'Speed'
                      : answers.biggestStruggle === 3
                        ? 'Accuracy'
                        : 'Consistency'
                }`,
              },
              {
                stepId: 'confirmedDates' as QuizStepId,
                label: 'Exam Dates',
                val: answers.customExamDates?.iatDate
                  ? `Custom IAT: ${answers.customExamDates.iatDate}`
                  : `Cycle Defaults (IAT ${formatReadableDate(config.examDates.iatDate)})`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0 text-xs gap-2"
              >
                <div>
                  <span className="font-semibold text-zinc-900">{item.label}:</span>
                  <span className="ml-2 font-bold text-zinc-800">{item.val}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentStepId(item.stepId);
                    setStep('quiz');
                  }}
                  className="px-2.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-[11px] transition-colors shrink-0 cursor-pointer"
                >
                  Edit
                </button>
              </div>
            ))}

            <div className="pt-3 border-t border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <label htmlFor="roadmap-start-date" className="font-bold text-zinc-900">
                Roadmap Start Date (Day 1):
              </label>
              <input
                id="roadmap-start-date"
                type="date"
                value={startDateIso}
                onChange={(e) => setStartDateIso(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-zinc-300 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setCurrentStepId(activeStepIds[activeStepIds.length - 1]);
                setStep('quiz');
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 font-semibold text-xs border border-zinc-200 transition-colors cursor-pointer"
            >
              ← Back to Steps
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              className="px-6 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-black text-sm transition-all shadow-md active:scale-[0.98] cursor-pointer"
            >
              Generate My Roadmap →
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SCREEN 4: RESULTS & A4 DOCUMENT PREVIEW */}
      {/* =================================================================== */}
      {step === 'result' && generatedModel && (
        <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
          <div className="roadmap-no-print bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-xs mb-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-zinc-900 text-white px-2 py-0.5 rounded">
                    Active Roadmap · v{generatedModel.engineVersion}
                  </span>
                  {cloudSaveStatus === 'saved' && (
                    <span className="text-[11px] text-emerald-700 font-semibold">Saved to account</span>
                  )}
                  {cloudSaveStatus === 'saving' && (
                    <span className="text-[11px] text-zinc-500 font-medium">Saving...</span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-zinc-950 mt-1">
                  {generatedModel.trackTitle}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5 font-mono">
                  Ref {generatedModel.referenceId} · {generatedModel.startDate} to {generatedModel.endDate}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pdfGenerating}
                  onClick={() => handleDownloadPdf()}
                  className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{pdfGenerating ? 'Generating PDF...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs flex items-center gap-1.5 border border-zinc-300 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Print / Save PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStep('review')}
                  className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold text-xs border border-zinc-200 transition-colors cursor-pointer"
                >
                  Edit Answers
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmRetakeModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 font-semibold text-xs border border-zinc-200 transition-colors cursor-pointer"
                >
                  Retake
                </button>
              </div>
            </div>

            {pdfError && (
              <div
                role="alert"
                className="mt-3 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 flex items-start gap-2 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{pdfError}</span>
              </div>
            )}

            {cloudSaveStatus === 'error' && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span>
                  <strong>Cloud Save Notice:</strong> Generated on screen, but cloud sync failed ({cloudSaveError}).
                </span>
                <button
                  type="button"
                  onClick={handleRetrySave}
                  className="px-3 py-1 bg-amber-200 hover:bg-amber-300 rounded font-bold text-amber-950 transition-colors cursor-pointer"
                >
                  Retry Saving
                </button>
              </div>
            )}
          </div>

          <RoadmapA4Sheet
            model={generatedModel}
            studentName={user?.displayName || 'Student'}
            studentEmail={user?.email || undefined}
          />
        </div>
      )}

      {confirmRetakeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-zinc-200">
            <h3 className="text-lg font-black text-zinc-900 mb-2">Retake Roadmap Questionnaire?</h3>
            <p className="text-xs text-zinc-600 leading-relaxed mb-6">
              This resets your questionnaire selections so you can generate an updated roadmap. Your existing cloud record will update once you finish.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRetakeModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRetakeConfirmed}
                className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Yes, Retake
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </LightWorkspaceShell>
  );
};
