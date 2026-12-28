/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useFirebase } from '../../components/FirebaseProvider';
import { PageId } from '../../data/iatxPortalData';
import { AlertCircle, Download, Printer } from 'lucide-react';
import {
  formatAnswersToCode,
  generateRoadmap,
  parseAnswersCode,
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
  ConfidenceCode,
  ExamTrackCode,
  MockExpCode,
  PlanLengthMonths,
  RestDayCode,
  RoadmapFeatureConfig,
  RoadmapOutputModel,
  RoadmapQuizAnswers,
  StruggleCode,
  StudentStatusCode,
  StudyHoursCode,
  StudentRoadmapDoc,
  SubjectsStudiedCode,
} from './types';
import { DEFAULT_ROADMAP_FEATURE_CONFIG } from './syllabusContent';

interface RoadmapGeneratorFlowProps {
  onNavigatePage: (page: PageId) => void;
}

type StepState = 'intro' | 'quiz' | 'review' | 'result';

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
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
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

  // Subscribe / load feature config
  useEffect(() => {
    const unsubscribe = subscribeRoadmapConfig(
      (newConfig) => {
        setConfig(newConfig);
        setConfigLoaded(true);
      },
      () => {
        // Fallback already handled in storage
        setConfigLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Load existing student roadmap from Firestore or local draft
  useEffect(() => {
    let active = true;
    if (!authReady) return;

    if (!user) {
      setLoadingSaved(false);
      // Restore local draft if available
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
          const parsed = parseAnswersCode(docData.a);
          if (parsed) {
            setAnswers(parsed);
          }
          if (docData.d) {
            setStartDateIso(docData.d);
          }
          setStep((prev) => (prev === 'intro' ? 'result' : prev));
        } else {
          // Check local draft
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

  // Handle draft saving on answer changes during quiz
  const updateAnswer = useCallback(
    <K extends keyof RoadmapQuizAnswers>(key: K, val: RoadmapQuizAnswers[K]) => {
      setAnswers((prev) => {
        const updated = { ...prev, [key]: val };
        saveLocalQuizDraft(updated);
        return updated;
      });
    },
    []
  );

  // Compute generated roadmap model
  const generatedModel: RoadmapOutputModel | null = useMemo(() => {
    if (step !== 'result') return null;
    const code = formatAnswersToCode(answers);
    return generateRoadmap(1, code, startDateIso, config);
  }, [step, answers, startDateIso, config]);

  // Trigger roadmap generation & save
  const handleGenerate = async () => {
    if (!user) {
      openAuthModal('signup', 'Sign in to generate and save your personalized roadmap.');
      return;
    }

    const code = formatAnswersToCode(answers);
    setStep('result');
    setCloudSaveStatus('saving');
    setCloudSaveError('');

    try {
      const res = await saveMyRoadmap(user.uid, code, startDateIso);
      if (res.ok) {
        setCloudSaveStatus('saved');
        setSavedDoc({
          v: 1,
          a: code,
          d: startDateIso,
          t: null,
          seen: false,
          p: '',
        });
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
    setCloudSaveStatus('saving');
    const res = await saveMyRoadmap(user.uid, code, startDateIso);
    if (res.ok) {
      setCloudSaveStatus('saved');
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
    setCurrentQuestionIndex(0);
    setStep('quiz');
  };

  const handleRetakeConfirmed = () => {
    setConfirmRetakeModalOpen(false);
    clearLocalQuizDraft();
    setSavedDoc(null);
    setCurrentQuestionIndex(0);
    setStep('quiz');
  };

  const handleDownloadPdf = async () => {
    if (!generatedModel || pdfGenerating) return;
    setPdfGenerating(true);
    setPdfError(null);
    try {
      await downloadRoadmapPdf({
        model: generatedModel,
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

  // Guard: if config disabled and not admin, display "Not available yet"
  if (configLoaded && !config.enabled && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] text-zinc-900 py-12 px-4 sm:px-6">
        <div className="max-w-xl mx-auto text-center bg-white p-8 sm:p-10 rounded-2xl border border-zinc-200 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-full bg-zinc-100 flex items-center justify-center text-zinc-600 mb-4 text-2xl">
            📅
          </div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-900 mb-2">
            Not Available Yet
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed mb-6">
            The IAT 2027 Personalized Roadmap Generator is currently being tuned and scheduled for the upcoming preparation cycle. Please check back soon or explore our active tools below.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigatePage('rank-predictor')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-xs transition-colors"
            >
              Open Rank Predictor
            </button>
            <button
              type="button"
              onClick={() => onNavigatePage('college-decider')}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 font-semibold text-xs transition-colors border border-zinc-200"
            >
              Open College Decider
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-zinc-900 font-sans pb-16">
      {/* Admin preview banner if disabled for public */}
      {!config.enabled && isAdmin && (
        <div className="bg-amber-500 text-zinc-950 px-4 py-2 text-xs font-bold text-center tracking-tight shadow-sm flex items-center justify-center gap-2">
          <span>⚠️ Admin Preview Mode:</span>
          <span className="font-medium">
            This feature is currently <strong>OFF</strong> for students in navigation/routes. You are viewing it because you are signed in as administrator.
          </span>
        </div>
      )}

      {/* =================================================================== */}
      {/* SCREEN 1: INTRO */}
      {/* =================================================================== */}
      {step === 'intro' && (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          {/* Header Title */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <span className="inline-block px-3 py-1 bg-zinc-200 text-zinc-800 text-[11px] font-bold uppercase tracking-wider rounded-md mb-3">
              Official IISER Aptitude Test 2027 Prep
            </span>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-950 mb-3">
              Personalized Roadmap Generator
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
              Answer 13 quick questions about your target exams, study hours, and confidence. Get a high-density, printable A4 preparation sheet engineered around official syllabus overlap.
            </p>
          </div>

          {/* Returning Student Notice Card */}
          {savedDoc && savedDoc.a && (
            <div className="mb-8 p-5 sm:p-6 bg-white rounded-2xl border-2 border-zinc-900 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-mono uppercase bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                  Saved Roadmap Found
                </span>
                <h3 className="text-base font-bold text-zinc-900 mt-1">
                  You already have an active roadmap on file (Ref #{savedDoc.a})
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Start Date: {savedDoc.d || 'Current cycle'} · Engine v{savedDoc.v || 1}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('result')}
                  className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs transition-colors shadow-sm"
                >
                  View My Roadmap
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRetakeModalOpen(true)}
                  className="px-3 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-xs transition-colors border border-zinc-200"
                >
                  Retake
                </button>
              </div>
            </div>
          )}

          {/* Core Feature Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
              <div className="text-xl mb-2">🎯</div>
              <h4 className="font-bold text-sm text-zinc-900 mb-1">
                Zero AI Guesswork
              </h4>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Deterministic mathematical logic. Every answer directly recalculates subject hour splits and foundation priority.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
              <div className="text-xl mb-2">📄</div>
              <h4 className="font-bold text-sm text-zinc-900 mb-1">
                Single-Page A4 Sheet
              </h4>
              <p className="text-xs text-zinc-600 leading-relaxed">
                No endless app scrolling. You get a clean, high-density vector sheet formatted to pin right at your study table.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-zinc-200 shadow-xs">
              <div className="text-xl mb-2">🔄</div>
              <h4 className="font-bold text-sm text-zinc-900 mb-1">
                Built-In Catch-Up Rule
              </h4>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Missed a week or fell sick? Your plan includes weekend buffer days and strict rules so you never abandon your prep.
              </p>
            </div>
          </div>

          {/* Academic Transparency Box */}
          <div className="bg-zinc-100 border border-zinc-200 p-4 rounded-xl text-xs text-zinc-600 mb-8 leading-relaxed">
            <strong className="text-zinc-900">Safety &amp; Transparency Notice: </strong>
            This generator provides a disciplined study framework based on your declared strengths and official syllabus catalogs. It does not predict ranks or guarantee admission into any IISER or NISER. Admission depends strictly on your performance on exam day.
          </div>

          {verifyEmailNotice && (
            <div
              role="alert"
              className="mb-6 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950"
            >
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Please verify your email address (check your inbox for the verification link) before generating and saving your roadmap.
              </span>
            </div>
          )}

          {/* Action CTA */}
          <div className="flex flex-col items-center justify-center gap-3">
            <button
              type="button"
              disabled={loadingSaved}
              onClick={handleStartQuiz}
              className="w-full sm:w-auto min-w-[280px] px-8 py-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:opacity-60 text-white font-extrabold text-sm transition-all shadow-md active:scale-[0.98] text-center"
            >
              {loadingSaved
                ? 'Checking Saved Roadmap...'
                : savedDoc
                ? 'Start Fresh Roadmap (2 mins)'
                : 'Begin Roadmap Questionnaire (2 mins)'}
            </button>

            <button
              type="button"
              onClick={() => onNavigatePage('rank-predictor')}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 transition-colors"
            >
              ← Back to Rank Predictor
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SCREEN 2: 13-QUESTION FLOW */}
      {/* =================================================================== */}
      {step === 'quiz' && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          {/* Progress Indicator */}
          <div className="mb-6">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-600 mb-2">
              <span>Question {currentQuestionIndex + 1} of 13</span>
              <span className="font-mono text-zinc-400">
                {Math.round(((currentQuestionIndex + 1) / 13) * 100)}% Complete
              </span>
            </div>
            <div className="w-full h-2 bg-zinc-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-zinc-900 transition-all duration-200 ease-out"
                style={{ width: `${((currentQuestionIndex + 1) / 13) * 100}%` }}
              />
            </div>
          </div>

          {/* Card containing current question */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-8 shadow-sm mb-6">
            {/* Question 1: Exams Track */}
            {currentQuestionIndex === 0 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 1 of 13 · Target Exams
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which exams are you preparing for in 2027?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Select your exact preparation combination. The roadmap will adjust subject depth and syllabus overlap accordingly.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 1 as ExamTrackCode,
                      title: 'IAT Only (IISER Aptitude Test)',
                      desc: 'Dedicated single focus on IISER/IISc. Equal 4-subject balance (PCM+B).',
                    },
                    {
                      val: 2 as ExamTrackCode,
                      title: 'IAT + JEE Main',
                      desc: 'Dual preparation. Core PCM aligned with JEE Main Sessions 1 & 2 plus IAT Biology basics.',
                    },
                    {
                      val: 3 as ExamTrackCode,
                      title: 'IAT + JEE Main + JEE Advanced',
                      desc: 'Full engineering & science track. High depth in Physics, Chemistry, Maths with multi-concept problems.',
                    },
                    {
                      val: 4 as ExamTrackCode,
                      title: 'IAT + NEET',
                      desc: 'Medical & research track. Biology focus + NCERT Physics and Chemistry aligned with NEET.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('examTrack', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.examTrack === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.examTrack === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.examTrack === opt.val && (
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

            {/* Question 2: Plan Length */}
            {currentQuestionIndex === 1 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 2 of 13 · Horizon
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How long should your preparation plan run?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Choose your timeframe. The engine distributes phases and builds revision weeks automatically.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 3 as PlanLengthMonths,
                      title: '3 Months (High-Intensity Crash / Final Lap)',
                      desc: 'Best if exams are approaching soon or if you have already covered most theory.',
                    },
                    {
                      val: 4 as PlanLengthMonths,
                      title: '4 Months (Recommended Balanced Pace)',
                      desc: 'Ideal pace allowing foundation strengthening, mock tests, and a dedicated revision phase.',
                    },
                    {
                      val: 5 as PlanLengthMonths,
                      title: '5 Months (Comprehensive Ground-Up)',
                      desc: 'Thorough coverage from fundamentals to advanced practice sets with ample buffer weeks.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('planLengthMonths', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.planLengthMonths === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.planLengthMonths === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.planLengthMonths === opt.val && (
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

            {/* Question 3: Status */}
            {currentQuestionIndex === 2 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 3 of 13 · Current Status
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  What is your academic status for 2027?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Class 12 students receive balanced board buffers, while droppers get full-time entrance focus.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 1 as StudentStatusCode,
                      title: 'Class 12 Student (Appearing in 2027 Boards)',
                      desc: 'Includes lighter entrance workload during Feb-March board exam windows.',
                    },
                    {
                      val: 2 as StudentStatusCode,
                      title: 'Dropper / Gap Year (Full Time Preparation)',
                      desc: 'Direct continuous entrance focus with rigorous mock rhythms and test analysis.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('studentStatus', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.studentStatus === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.studentStatus === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.studentStatus === opt.val && (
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

            {/* Question 4: Subjects Studied */}
            {currentQuestionIndex === 3 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 4 of 13 · Stream Background
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which subject combination did you take in Class 11 &amp; 12?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  IAT has 4 compulsory sections (Physics, Chemistry, Maths, Biology). We tailor the fourth subject strategy accordingly.
                </p>

                <div className="space-y-3">
                  {[
                    {
                      val: 1 as SubjectsStudiedCode,
                      title: 'PCM (Physics, Chemistry, Maths)',
                      desc: 'Focus on PCM scoring with high-yield introductory Biology topics for easy IAT bonus marks.',
                    },
                    {
                      val: 2 as SubjectsStudiedCode,
                      title: 'PCB (Physics, Chemistry, Biology)',
                      desc: 'Focus on PCB mastery with foundational Class 11/12 Maths chapters (Vectors, Matrices, Stats).',
                    },
                    {
                      val: 3 as SubjectsStudiedCode,
                      title: 'PCMB (Physics, Chemistry, Maths, Biology)',
                      desc: 'Full 4-subject balance. Equal attention across all sections to maximize composite IAT score.',
                    },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('subjectsStudied', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.subjectsStudied === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.subjectsStudied === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.subjectsStudied === opt.val && (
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

            {/* Question 5: Physics Confidence */}
            {currentQuestionIndex === 4 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 5 of 13 · Subject Confidence
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How confident do you feel in Physics?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Weak subjects receive dedicated theory foundation hours; strong subjects focus on timed problem solving.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as ConfidenceCode, title: 'Weak (Need basics & NCERT first)', desc: 'Struggling with mechanics, formulas, or derivations.' },
                    { val: 2 as ConfidenceCode, title: 'Okay / Moderate (Concepts clear, need practice)', desc: 'Understand the theory, but make calculation or formula errors.' },
                    { val: 3 as ConfidenceCode, title: 'Strong (High-scoring & reliable)', desc: 'Consistent accuracy, comfortable with advanced PYQs.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('physicsConfidence', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.physicsConfidence === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.physicsConfidence === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.physicsConfidence === opt.val && (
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

            {/* Question 6: Chemistry Confidence */}
            {currentQuestionIndex === 5 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 6 of 13 · Subject Confidence
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How confident do you feel in Chemistry?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Chemistry is the highest-scoring section on IAT. We calibrate Physical, Organic, and Inorganic loads.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as ConfidenceCode, title: 'Weak (Need basics & NCERT first)', desc: 'Trouble with organic reactions, mechanisms, or physical formulas.' },
                    { val: 2 as ConfidenceCode, title: 'Okay / Moderate (Concepts clear, need practice)', desc: 'Decent at NCERT line-by-line, but slow in physical calculations.' },
                    { val: 3 as ConfidenceCode, title: 'Strong (High-scoring & reliable)', desc: 'Strong recall of reactions and quick numerical mastery.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('chemistryConfidence', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.chemistryConfidence === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.chemistryConfidence === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.chemistryConfidence === opt.val && (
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

            {/* Question 7: Maths Confidence */}
            {currentQuestionIndex === 6 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 7 of 13 · Subject Confidence
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How confident do you feel in Mathematics?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  {answers.subjectsStudied === 2
                    ? 'As a PCB student, mark Weak so the plan focuses on high-yield, accessible IAT maths chapters.'
                    : 'IAT maths tests conceptual understanding over brute calculation.'}
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as ConfidenceCode, title: 'Weak (Need basics & NCERT first)', desc: 'Fear of calculus, trigonometry, or coordinate geometry.' },
                    { val: 2 as ConfidenceCode, title: 'Okay / Moderate (Concepts clear, need practice)', desc: 'Can solve standard questions but stumble on multi-step problems.' },
                    { val: 3 as ConfidenceCode, title: 'Strong (High-scoring & reliable)', desc: 'Fast, accurate, and comfortable with rigorous proof and problem solving.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('mathsConfidence', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.mathsConfidence === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.mathsConfidence === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.mathsConfidence === opt.val && (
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

            {/* Question 8: Biology Confidence */}
            {currentQuestionIndex === 7 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 8 of 13 · Subject Confidence
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How confident do you feel in Biology?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  {answers.subjectsStudied === 1
                    ? 'As a PCM student, mark Weak so the plan provides a curated list of easy NCERT chapters for bonus IAT marks.'
                    : 'NCERT mastery in Genetics, Ecology, and Human Physiology is paramount.'}
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as ConfidenceCode, title: 'Weak (Need basics & NCERT first)', desc: 'Haven\'t studied bio since 10th or struggle with diagrams and terminology.' },
                    { val: 2 as ConfidenceCode, title: 'Okay / Moderate (Concepts clear, need practice)', desc: 'Familiar with core themes, need line-by-line NCERT revision.' },
                    { val: 3 as ConfidenceCode, title: 'Strong (High-scoring & reliable)', desc: 'Thorough NCERT recall, confident with diagrams and statement questions.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('biologyConfidence', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.biologyConfidence === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.biologyConfidence === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.biologyConfidence === opt.val && (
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

            {/* Question 9: Weekday Study Hours */}
            {currentQuestionIndex === 8 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 9 of 13 · Study Time
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How many hours can you realistically self-study on a Weekday?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Do not count coaching lectures or school hours. Enter focused, distraction-free desk study.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as StudyHoursCode, title: 'Under 2 hours (~1.5 hrs/day)', desc: 'Tight schedule due to regular school/coaching commitments.' },
                    { val: 2 as StudyHoursCode, title: 'About 3 hours (3 hrs/day)', desc: 'Steady, manageable daily self-study window.' },
                    { val: 3 as StudyHoursCode, title: 'About 5 hours (5 hrs/day)', desc: 'Solid dedicated study block for deep topic coverage.' },
                    { val: 4 as StudyHoursCode, title: 'Over 6 hours (~7 hrs/day)', desc: 'Full-time intensive study schedule (typical for droppers).' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('weekdayHours', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.weekdayHours === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.weekdayHours === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.weekdayHours === opt.val && (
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

            {/* Question 10: Weekend Study Hours */}
            {currentQuestionIndex === 9 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 10 of 13 · Study Time
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How many hours can you self-study on a Weekend day?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Weekends are used for mock tests, extensive chapter problem-solving, and clearing backlog.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as StudyHoursCode, title: 'Under 2 hours (~1.5 hrs/day)', desc: 'Limited weekend availability.' },
                    { val: 2 as StudyHoursCode, title: 'About 3 hours (3 hrs/day)', desc: 'Moderate weekend study pace.' },
                    { val: 3 as StudyHoursCode, title: 'About 5 hours (5 hrs/day)', desc: 'Good weekend depth allowing a full test + review.' },
                    { val: 4 as StudyHoursCode, title: 'Over 6 hours (~7 hrs/day)', desc: 'High-intensity weekend sprints and cumulative revision.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('weekendHours', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.weekendHours === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.weekendHours === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.weekendHours === opt.val && (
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

            {/* Question 11: Mock Tests Taken */}
            {currentQuestionIndex === 10 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 11 of 13 · Testing Experience
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  How many full-syllabus mock tests have you taken so far?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  We schedule your first mock test and analysis frequency based on your current testing rhythm.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as MockExpCode, title: 'None yet (0 tests)', desc: 'Starting from scratch; plan builds topic mastery before full tests.' },
                    { val: 2 as MockExpCode, title: 'A few (1 to 5 tests)', desc: 'Some exam experience, need to refine pacing and question selection.' },
                    { val: 3 as MockExpCode, title: 'Regular practice (6+ tests)', desc: 'Comfortable with 3-hour exam endurance, focusing on error logs.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('mockExperience', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.mockExperience === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.mockExperience === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.mockExperience === opt.val && (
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

            {/* Question 12: Biggest Struggle */}
            {currentQuestionIndex === 11 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 12 of 13 · Diagnostic
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  What is your single biggest struggle in exam prep?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  Your answer adjusts the practice style recommendation and daily done-when checkpoints.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as StruggleCode, title: 'Conceptual Clarity & Theory', desc: 'Struggling to understand underlying fundamentals and derivations.' },
                    { val: 2 as StruggleCode, title: 'Speed & Time Management', desc: 'Running out of time during exams, leaving questions unattempted.' },
                    { val: 3 as StruggleCode, title: 'Negative Marking & Accuracy', desc: 'Making silly mistakes, misreading questions, losing marks.' },
                    { val: 4 as StruggleCode, title: 'Consistency & Daily Discipline', desc: 'Studying in bursts, getting distracted, falling behind on schedule.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('biggestStruggle', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.biggestStruggle === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.biggestStruggle === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.biggestStruggle === opt.val && (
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

            {/* Question 13: Rest Day */}
            {currentQuestionIndex === 12 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Step 13 of 13 · Buffer &amp; Rest
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-zinc-900 mt-1 mb-2">
                  Which day would you like as your weekly buffer / rest day?
                </h2>
                <p className="text-xs text-zinc-500 mb-6">
                  A rest day prevents mental burnout and acts as a buffer to absorb unfinished tasks from the week.
                </p>

                <div className="space-y-3">
                  {[
                    { val: 1 as RestDayCode, title: 'No Full Rest Day', desc: 'Study 7 days a week with light evening review on weekends.' },
                    { val: 2 as RestDayCode, title: 'Sunday (Recommended)', desc: 'Standard weekly reset day with buffer catch-up in the morning.' },
                    { val: 3 as RestDayCode, title: 'Saturday', desc: 'Saturday off or buffer, reserving Sunday for mock tests.' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => updateAnswer('restDay', opt.val)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 min-h-[48px] ${
                        answers.restDay === opt.val
                          ? 'border-zinc-900 bg-zinc-50 text-zinc-950 font-semibold shadow-xs'
                          : 'border-zinc-200 hover:border-zinc-300 bg-white text-zinc-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          answers.restDay === opt.val
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300'
                        }`}
                      >
                        {answers.restDay === opt.val && (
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
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                if (currentQuestionIndex > 0) {
                  setCurrentQuestionIndex((prev) => prev - 1);
                } else {
                  setStep('intro');
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 font-semibold text-xs border border-zinc-200 transition-colors cursor-pointer min-h-[44px]"
            >
              ← Back
            </button>

            {currentQuestionIndex < 12 ? (
              <button
                type="button"
                onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-xs transition-colors cursor-pointer min-h-[44px] shadow-sm"
              >
                Next Question →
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
      {/* SCREEN 3: REVIEW ANSWERS SCREEN */}
      {/* =================================================================== */}
      {step === 'review' && (
        <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
          <div className="text-center mb-6">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Confirm Your Details
            </span>
            <h2 className="text-2xl font-black text-zinc-950 mt-1">
              Review Your Questionnaire Answers
            </h2>
            <p className="text-xs text-zinc-600 mt-1">
              Ensure every selection is accurate. You can edit any question before generating your A4 roadmap.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 shadow-sm mb-6 space-y-3">
            {[
              {
                qNum: 1,
                label: 'Exams Track',
                val:
                  answers.examTrack === 1
                    ? 'IAT Only'
                    : answers.examTrack === 2
                    ? 'IAT + JEE Main'
                    : answers.examTrack === 3
                    ? 'IAT + JEE Main + JEE Advanced'
                    : 'IAT + NEET',
              },
              {
                qNum: 2,
                label: 'Plan Horizon',
                val: `${answers.planLengthMonths} Months`,
              },
              {
                qNum: 3,
                label: 'Student Status',
                val: answers.studentStatus === 1 ? 'Class 12 (Board Appearing)' : 'Dropper / Gap Year',
              },
              {
                qNum: 4,
                label: 'Subjects Background',
                val: answers.subjectsStudied === 1 ? 'PCM' : answers.subjectsStudied === 2 ? 'PCB' : 'PCMB',
              },
              {
                qNum: 5,
                label: 'Physics Confidence',
                val: answers.physicsConfidence === 1 ? 'Weak' : answers.physicsConfidence === 2 ? 'Moderate' : 'Strong',
              },
              {
                qNum: 6,
                label: 'Chemistry Confidence',
                val: answers.chemistryConfidence === 1 ? 'Weak' : answers.chemistryConfidence === 2 ? 'Moderate' : 'Strong',
              },
              {
                qNum: 7,
                label: 'Maths Confidence',
                val: answers.mathsConfidence === 1 ? 'Weak' : answers.mathsConfidence === 2 ? 'Moderate' : 'Strong',
              },
              {
                qNum: 8,
                label: 'Biology Confidence',
                val: answers.biologyConfidence === 1 ? 'Weak' : answers.biologyConfidence === 2 ? 'Moderate' : 'Strong',
              },
              {
                qNum: 9,
                label: 'Weekday Study Hours',
                val: answers.weekdayHours === 1 ? '< 2 hrs' : answers.weekdayHours === 2 ? '~3 hrs' : answers.weekdayHours === 3 ? '~5 hrs' : '6+ hrs',
              },
              {
                qNum: 10,
                label: 'Weekend Study Hours',
                val: answers.weekendHours === 1 ? '< 2 hrs' : answers.weekendHours === 2 ? '~3 hrs' : answers.weekendHours === 3 ? '~5 hrs' : '6+ hrs',
              },
              {
                qNum: 11,
                label: 'Mock Test Experience',
                val: answers.mockExperience === 1 ? 'None yet' : answers.mockExperience === 2 ? 'A few (1–5)' : 'Regular (6+)',
              },
              {
                qNum: 12,
                label: 'Biggest Challenge',
                val:
                  answers.biggestStruggle === 1
                    ? 'Concepts'
                    : answers.biggestStruggle === 2
                    ? 'Speed'
                    : answers.biggestStruggle === 3
                    ? 'Accuracy'
                    : 'Consistency',
              },
              {
                qNum: 13,
                label: 'Rest / Buffer Day',
                val: answers.restDay === 1 ? 'None' : answers.restDay === 2 ? 'Sunday' : 'Saturday',
              },
            ].map((item) => (
              <div
                key={item.qNum}
                className="flex items-center justify-between py-2 border-b border-zinc-100 last:border-0 text-xs"
              >
                <div>
                  <span className="text-zinc-500 font-medium mr-2">Q{item.qNum}.</span>
                  <span className="font-semibold text-zinc-900">{item.label}:</span>
                  <span className="ml-2 font-bold text-zinc-800">{item.val}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCurrentQuestionIndex(item.qNum - 1);
                    setStep('quiz');
                  }}
                  className="px-2.5 py-1 rounded bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold text-[11px] transition-colors"
                >
                  Edit
                </button>
              </div>
            ))}

            {/* Start Date Selection */}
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
                setCurrentQuestionIndex(12);
                setStep('quiz');
              }}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-700 font-semibold text-xs border border-zinc-200 transition-colors"
            >
              ← Back to Questions
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              className="px-6 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-black text-sm transition-all shadow-md active:scale-[0.98]"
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
          {/* Top Control Header */}
          <div className="roadmap-no-print bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 shadow-xs mb-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-zinc-900 text-white px-2 py-0.5 rounded">
                    Your Active Roadmap
                  </span>
                  {cloudSaveStatus === 'saved' && (
                    <span className="text-[11px] text-emerald-700 font-semibold">
                      ✓ Saved to your account
                    </span>
                  )}
                  {cloudSaveStatus === 'saving' && (
                    <span className="text-[11px] text-zinc-500 font-medium">
                      Saving to cloud...
                    </span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-zinc-950 mt-1">
                  {generatedModel.trackTitle}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5 font-mono">
                  Ref #{generatedModel.codeString} · Valid: {generatedModel.startDate} to {generatedModel.endDate}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pdfGenerating}
                  onClick={handleDownloadPdf}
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

            {/* Offline / Cloud Save Error Banner */}
            {cloudSaveStatus === 'error' && (
              <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                <span>
                  <strong>Cloud Save Notice:</strong> Roadmap is generated on screen but could not save to cloud ({cloudSaveError}).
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

          {/* Full Unclipped A4 Document Preview */}
          <RoadmapA4Sheet
            model={generatedModel}
            studentName={user?.displayName || 'Student'}
            studentEmail={user?.email || undefined}
          />

          {/* Bottom Footer Note */}
          <div className="roadmap-no-print mt-5 text-center text-xs text-zinc-500">
            <p>
              Use <strong>Download PDF</strong> for an instant multi-section A4 document, or <strong>Print / Save PDF</strong> with background graphics enabled.
            </p>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* RETAKE CONFIRMATION MODAL */}
      {/* =================================================================== */}
      {confirmRetakeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-zinc-200">
            <h3 className="text-lg font-black text-zinc-900 mb-2">
              Retake Roadmap Questionnaire?
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed mb-6">
              Retaking the questionnaire will reset your answers and allow you to generate an updated roadmap. Your previous schedule will be replaced once you generate the new one.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRetakeModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRetakeConfirmed}
                className="px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold transition-colors"
              >
                Yes, Retake Questionnaire
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
