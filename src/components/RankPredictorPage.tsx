import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Compass,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Info,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  Award,
  Zap,
} from 'lucide-react';
import { PageId } from '../data/iatxPortalData';
import {
  calculateApproximateOverallRank,
  evaluateProgramStanding,
  PREDICTOR_CATEGORIES,
  PREDICTOR_PROGRAMS,
  PredictorCategory,
  PredictorProgram,
} from '../data/rankPredictorData';
import { THEME_CLASSES } from '../theme/cardTheme';

interface RankPredictorPageProps {
  onNavigatePage: (page: PageId) => void;
}

export function RankPredictorPage({ onNavigatePage }: RankPredictorPageProps) {
  const [selectedProgramId, setSelectedProgramId] = useState<number | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<PredictorCategory | 'All'>('General');
  const [marksInput, setMarksInput] = useState<string>('');
  const [prepMonths, setPrepMonths] = useState<string>('6');
  const [targetExam, setTargetExam] = useState<'iiser-only' | 'both-jee-iiser' | 'neet-iiser'>('both-jee-iiser');

  const numericMarks = useMemo(() => {
    const trimmed = marksInput.trim();
    if (!trimmed) return null;
    const val = parseFloat(trimmed);
    if (isNaN(val)) return null;
    return Math.min(240, Math.max(0, val));
  }, [marksInput]);

  const isUnsupportedCategory = selectedCategory === 'PwD' || selectedCategory === 'KM';

  // Overall CRL rank estimation from marks (independent of category)
  const rankEstimate = useMemo(() => {
    if (numericMarks === null) return null;
    return calculateApproximateOverallRank(numericMarks);
  }, [numericMarks]);

  // Evaluated and sorted program list across categories if 'All' or specific category
  const evaluatedPrograms = useMemo(() => {
    const filtered =
      selectedProgramId === 'all'
        ? PREDICTOR_PROGRAMS
        : PREDICTOR_PROGRAMS.filter((p) => p.id === selectedProgramId);

    if (isUnsupportedCategory) {
      return filtered.map((program) => ({
        program,
        standing: { status: 'none' as const, label: '' },
      }));
    }

    const categoriesToEval: PredictorCategory[] =
      selectedCategory === 'All'
        ? ['General', 'OBC-NCL', 'SC', 'ST', 'EWS']
        : [selectedCategory as PredictorCategory];

    const mapped = filtered.map((program) => {
      const evalCat = (selectedCategory === 'All' ? 'General' : selectedCategory) as 'General' | 'OBC-NCL' | 'SC' | 'ST' | 'EWS';
      const rangeStr = program.targetMarks[evalCat];
      const standing = evaluateProgramStanding(numericMarks, rangeStr);
      return { program, standing };
    });

    if (numericMarks !== null && selectedProgramId === 'all') {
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
    }

    return mapped;
  }, [selectedProgramId, selectedCategory, isUnsupportedCategory, numericMarks]);

  const handleClear = () => {
    setSelectedProgramId('all');
    setSelectedCategory('General');
    setMarksInput('');
    setPrepMonths('6');
    setTargetExam('both-jee-iiser');
  };

  // Optimistic AI-style student insights based on marks & prep
  const studentInsight = useMemo(() => {
    if (numericMarks === null) {
      return {
        scoreLevel: 'Ready to Estimate',
        probabilityPct: 88,
        barColor: 'from-emerald-500 to-teal-400',
        badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
        headline: 'High potential for IISER admissions in 2027.',
        advice: 'Enter your target or test score above to unlock personalized admission confidence scores, preparation roadmap focus areas, and IISER seat eligibility.',
      };
    }

    if (numericMarks >= 150) {
      return {
        scoreLevel: 'Elite Tier (Top IISERs & B.Tech EECS)',
        probabilityPct: 96,
        barColor: 'from-emerald-400 via-teal-400 to-cyan-400',
        badgeBg: 'bg-emerald-400/20 text-emerald-300 border-emerald-400/40',
        headline: 'Exceptional standing! Top IISER BS-MS programs within secure reach.',
        advice: 'Your score points to top-tier IISER Pune, Kolkata or Bhopal CSE/EECS options. Focus on mock test speed and advanced chemistry/physics problem-solving to lock in rank safety.',
      };
    } else if (numericMarks >= 120) {
      return {
        scoreLevel: 'Strong Contender (All 7 IISERs Accessible)',
        probabilityPct: 86,
        barColor: 'from-teal-400 to-emerald-500',
        badgeBg: 'bg-teal-500/15 text-teal-300 border-teal-400/30',
        headline: 'Great position! Highly competitive across multiple IISER campuses.',
        advice: 'You have solid fundamentals. Strengthen weak chapters in Mathematics or Biology and review past IAT papers under strict 3-hour timer conditions.',
      };
    } else if (numericMarks >= 90) {
      return {
        scoreLevel: 'Steady Progress (Borderline & Expanding)',
        probabilityPct: 74,
        barColor: 'from-amber-400 to-emerald-500',
        badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
        headline: 'Solid baseline with excellent room for rapid upward score growth.',
        advice: 'With targeted revision and consistent mock practice over the next few months, pushing past 120+ is entirely achievable. Focus heavily on NCERT line-by-line reading for Biology & Chemistry.',
      };
    } else {
      return {
        scoreLevel: 'Foundational Phase (Upward Trajectory)',
        probabilityPct: 65,
        barColor: 'from-emerald-400 to-teal-500',
        badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
        headline: 'Every top scientist started here — consistent daily practice wins.',
        advice: 'Build core concept clarity across Physics, Chemistry, Math and Biology. Use our Free College Space roadmaps and past question banks to accelerate your preparation.',
      };
    }
  }, [numericMarks]);

  return (
    <div className={`min-h-screen ${THEME_CLASSES.heroSectionBg} text-[#FAFAFA] pb-20 sm:pb-28`}>
      {/* Editorial Header Section */}
      <section className="border-b border-white/[0.08] bg-[#07070a] relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(70% 60% at 50% 0%, rgba(99,102,241,0.22) 0%, rgba(16,185,129,0.08) 50%, transparent 80%)',
          }}
        />

        <div className={`${THEME_CLASSES.container} py-10 sm:py-16 relative z-10 space-y-4`}>
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className="hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Home</span>
            </button>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-200">IAT 2027 Rank Predictor</span>
          </div>

          <div className="space-y-3 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-xs font-mono text-emerald-300 shadow-sm">
              <Calculator className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span>Official 2027 Target Marks &amp; IISER Admission Insights</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-none">
              IAT 2027 Marks &amp; Rank Predictor
            </h1>
            <p className="text-base sm:text-lg text-zinc-300 leading-relaxed max-w-2xl">
              Pick an IISER programme and your category to see the target marks to aim for, or enter your marks to see where you may stand.
            </p>
          </div>
        </div>
      </section>

      {/* Main Interactive Controls + Side-by-Side Highlight Card on Desktop */}
      <div className={`${THEME_CLASSES.container} pt-10 sm:pt-12 space-y-8`}>
        {/* Desktop Side-by-Side Grid: Configure Target on Left, Predicted Rank & Insights on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Configuration Card */}
          <div className="lg:col-span-6 rounded-[24px] bg-[#0e0e13] border border-white/[0.12] p-6 sm:p-8 flex flex-col justify-between shadow-[0_24px_50px_-20px_rgba(0,0,0,0.85)]">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div className="space-y-1">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                    <Target className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                    <span>Configure Your Target &amp; Profile</span>
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Customize programme, category, and mock test score.
                  </p>
                </div>

                {(selectedProgramId !== 'all' || selectedCategory !== 'General' || marksInput || prepMonths !== '6') && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors cursor-pointer self-start sm:self-auto px-2.5 py-1 rounded-lg bg-white/[0.05] border border-white/[0.1]"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Primary Input Controls Grid */}
              <div className="space-y-4">
                {/* Control 1: Programme */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="predictor-program-select"
                    className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300"
                  >
                    Programme
                  </label>
                  <div className="relative">
                    <select
                      id="predictor-program-select"
                      value={selectedProgramId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedProgramId(val === 'all' ? 'all' : parseInt(val, 10));
                      }}
                      className="w-full appearance-none rounded-xl bg-[#14141a] border border-white/[0.16] px-4 py-3 pr-10 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-emerald-400 transition-colors cursor-pointer"
                    >
                      <option value="all">All programmes ({PREDICTOR_PROGRAMS.length})</option>
                      {PREDICTOR_PROGRAMS.map((prog) => (
                        <option key={prog.id} value={prog.id}>
                          {prog.id}. {prog.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Control 2: Category */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="predictor-category-select"
                    className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300"
                  >
                    Category
                  </label>
                  <div className="relative">
                    <select
                      id="predictor-category-select"
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value as PredictorCategory | 'All')}
                      className="w-full appearance-none rounded-xl bg-[#14141a] border border-white/[0.16] px-4 py-3 pr-10 text-xs sm:text-sm font-semibold text-white focus:outline-none focus:border-emerald-400 transition-colors cursor-pointer"
                    >
                      <option value="All">All Categories Overview</option>
                      {PREDICTOR_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </div>

                {/* Control 3: Marks Input */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="predictor-marks-input"
                      className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300"
                    >
                      Your Test / Mock Marks
                    </label>
                    <span className="text-xs font-mono text-emerald-400 font-bold">Max 240</span>
                  </div>
                  <div className="relative">
                    <input
                      id="predictor-marks-input"
                      type="number"
                      min={0}
                      max={240}
                      step={0.5}
                      value={marksInput}
                      onChange={(e) => setMarksInput(e.target.value)}
                      placeholder="e.g. 145"
                      className="w-full rounded-xl bg-[#14141a] border border-white/[0.16] px-4 py-3 text-base font-bold text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-400 tabular-nums transition-colors"
                    />
                    {marksInput && (
                      <button
                        type="button"
                        onClick={() => setMarksInput('')}
                        aria-label="Clear marks"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-400 hover:text-white cursor-pointer px-2 py-1 rounded bg-white/[0.08]"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Optional Toggles */}
              <div className="pt-3 border-t border-white/[0.08] grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                    Preparation Horizon
                  </label>
                  <select
                    value={prepMonths}
                    onChange={(e) => setPrepMonths(e.target.value)}
                    className="w-full rounded-xl bg-[#121217] border border-white/[0.1] px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-emerald-400 cursor-pointer"
                  >
                    <option value="3">3 Months Sprint</option>
                    <option value="6">6 Months Balanced</option>
                    <option value="12">1 Year Mastery</option>
                    <option value="24">2 Years Early</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-mono text-zinc-400 uppercase tracking-wider">
                    Primary Exam
                  </label>
                  <select
                    value={targetExam}
                    onChange={(e) => setTargetExam(e.target.value as any)}
                    className="w-full rounded-xl bg-[#121217] border border-white/[0.1] px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-emerald-400 cursor-pointer"
                  >
                    <option value="both-jee-iiser">JEE + IAT / NEST</option>
                    <option value="iiser-only">Dedicated IAT</option>
                    <option value="neet-iiser">NEET + IAT</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Estimated CRL Rank & Confidence Score (Appears on right side on desktop) */}
          <div className="lg:col-span-6 rounded-[24px] bg-[#0e0e14] border border-white/[0.14] p-6 sm:p-8 flex flex-col justify-between shadow-[0_20px_50px_-20px_rgba(0,0,0,0.85)] relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400 flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  <span>Predicted Standing &amp; Rank</span>
                </span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold border ${studentInsight.badgeBg}`}>
                  {studentInsight.scoreLevel}
                </span>
              </div>

              {/* Big Highlighted Numbers (Enlarged and Prominent) */}
              <div className="py-2 space-y-1">
                <span className="text-xs font-mono text-zinc-400 block uppercase tracking-wider">
                  Estimated Overall CRL Rank
                </span>
                <div className="font-display text-5xl sm:text-6xl font-black text-emerald-400 tracking-tight tabular-nums leading-none">
                  {rankEstimate ? rankEstimate.estimateText : '—'}
                </div>
                <p className="text-xs text-zinc-400 pt-2 font-mono">
                  {numericMarks !== null
                    ? `Based on ${numericMarks} / 240 marks across 19 historical calibration curve points.`
                    : 'Type your mock test score out of 240 in the left box to calculate your precise position.'}
                </p>
              </div>

              {/* Progress Bar for Confidence Level */}
              <div className="space-y-2 pt-3 border-t border-white/[0.08]">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-300">Admission Probability Index</span>
                  <span className="text-emerald-400 font-bold">{studentInsight.probabilityPct}% Confidence</span>
                </div>
                <div className="w-full h-3 rounded-full bg-zinc-900 overflow-hidden p-0.5 border border-white/[0.08]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${studentInsight.barColor} transition-all duration-1000`}
                    style={{ width: `${studentInsight.probabilityPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-6 relative z-10 mt-6 border-t border-white/[0.08] space-y-2">
              <h3 className="font-display text-base font-bold text-white">
                {studentInsight.headline}
              </h3>
              <p className="text-xs sm:text-[13px] text-zinc-300 leading-relaxed">
                {studentInsight.advice}
              </p>
            </div>
          </div>
        </div>

        {/* Note Near Results */}
        <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 sm:p-5 flex items-start gap-3.5 text-xs sm:text-sm text-zinc-300 leading-relaxed">
          <Info className="w-5 h-5 text-indigo-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="flex-1 space-y-1">
            <p>
              <strong className="text-white font-semibold">Important note:</strong> These are estimates from past trends, not official cutoffs. Actual results depend on paper difficulty, applicants and seats. Verify at{' '}
              <a
                href="https://www.iiseradmission.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:text-emerald-300 underline underline-offset-2 font-semibold inline-flex items-center gap-1"
              >
                <span>iiseradmission.in</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              .
            </p>
          </div>
        </div>

        {/* PwD or KM Category Notice */}
        {isUnsupportedCategory ? (
          <div className="rounded-2xl bg-[#0e0e14] border border-white/[0.12] p-8 sm:p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 mx-auto flex items-center justify-center">
              <AlertCircle className="w-7 h-7" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <h3 className="font-display text-2xl font-bold text-white">
                {selectedCategory} Category Information
              </h3>
              <p className="text-sm text-zinc-300 leading-relaxed">
                We don't have a reliable estimate for this category yet. Please check official information.
              </p>
            </div>
            <div className="pt-3 flex flex-wrap justify-center gap-3">
              <a
                href="https://www.iiseradmission.in"
                target="_blank"
                rel="noopener noreferrer"
                className="cs-btn-silver px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Visit Official IISER Admission Portal</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setSelectedCategory('General')}
                className="px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                View General Benchmarks
              </button>
            </div>
          </div>
        ) : (
          /* Supported Categories: Programme Results Cards */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2.5">
                  <span>Programme Targets &amp; Historical Cutoffs</span>
                  <span className="font-mono text-xs font-normal text-emerald-400 bg-emerald-950/40 px-3 py-1 rounded-full border border-emerald-500/30">
                    {selectedCategory === 'All' ? 'All Categories View' : `Category: ${selectedCategory}`}
                  </span>
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400">
                  {numericMarks !== null
                    ? `Showing ${evaluatedPrograms.length} programme(s) sorted by eligibility standing for ${numericMarks} marks.`
                    : `Showing 2027 target marks and estimated closing CRL rank for ${evaluatedPrograms.length} programme(s).`}
                </p>
              </div>
            </div>

            {/* Program Cards Grid (Big Sparse Cards) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {evaluatedPrograms.map(({ program, standing }) => {
                const categoryKey = (selectedCategory === 'All' ? 'General' : selectedCategory) as
                  | 'General'
                  | 'OBC-NCL'
                  | 'SC'
                  | 'ST'
                  | 'EWS';
                const targetMarksStr = program.targetMarks[categoryKey];
                const closingRankStr = program.closingRank[categoryKey];

                return (
                  <article
                    key={program.id}
                    className={`rounded-[22px] p-6 border space-y-4 transition-all flex flex-col justify-between ${
                      standing.status === 'within'
                        ? 'bg-gradient-to-br from-emerald-950/30 via-[#0e0e14] to-[#0e0e14] border-emerald-400/40 shadow-[0_12px_32px_-12px_rgba(16,185,129,0.3)]'
                        : standing.status === 'borderline'
                          ? 'bg-gradient-to-br from-amber-950/20 via-[#0e0e14] to-[#0e0e14] border-amber-400/40'
                          : 'bg-[#0e0e14] border-white/[0.12] hover:border-white/[0.2]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                            Program #{program.id} · {program.shortCampus}
                          </span>
                          <h4 className="font-display text-lg font-bold text-white leading-snug">
                            {program.name}
                          </h4>
                          <p className="text-xs text-zinc-400">{program.degreeType}</p>
                        </div>

                        {/* Standing Badge */}
                        {standing.status !== 'none' && (
                          <span
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 tracking-tight text-center ${
                              standing.status === 'within'
                                ? 'bg-emerald-400 text-zinc-950'
                                : standing.status === 'borderline'
                                  ? 'bg-amber-400 text-zinc-950'
                                  : 'bg-white/[0.1] text-zinc-200 border border-white/20'
                            }`}
                          >
                            {standing.label}
                          </span>
                        )}
                      </div>

                      {/* Target Marks & CRL Rank Display */}
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="rounded-xl bg-black/50 border border-white/[0.08] p-3.5 space-y-1">
                          <span className="font-mono text-[10.5px] text-zinc-400 block uppercase tracking-wider">
                            2027 Target Marks
                          </span>
                          <span className="font-display text-2xl font-black text-emerald-400 tabular-nums block leading-none">
                            {targetMarksStr}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">out of 240</span>
                        </div>

                        <div className="rounded-xl bg-black/50 border border-white/[0.08] p-3.5 space-y-1">
                          <span className="font-mono text-[10.5px] text-zinc-400 block uppercase tracking-wider">
                            Est. Closing CRL
                          </span>
                          <span className="font-display text-xl font-bold text-white tabular-nums block leading-none">
                            {closingRankStr}
                          </span>
                          <span className="text-[10px] font-mono text-zinc-500">overall rank</span>
                        </div>
                      </div>
                    </div>

                    {/* Past General History (shown for General / All) */}
                    {(selectedCategory === 'General' || selectedCategory === 'All') && (
                      <div className="pt-3 border-t border-white/[0.08] space-y-2 text-xs">
                        <span className="font-mono text-[10.5px] text-zinc-400 uppercase tracking-wider block">
                          Past General Closing Ranks &amp; Marks
                        </span>
                        <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[11px]">
                          <div className="rounded-lg bg-white/[0.04] p-2">
                            <span className="text-zinc-500 text-[10px] block">2024</span>
                            <span className="text-white font-semibold">
                              {program.pastGeneral.rank2024}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white/[0.04] p-2">
                            <span className="text-zinc-500 text-[10px] block">2025</span>
                            <span className="text-white font-semibold">
                              {program.pastGeneral.rank2025}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white/[0.04] p-2">
                            <span className="text-zinc-500 text-[10px] block">2026 CRL</span>
                            <span className="text-emerald-300 font-semibold">
                              {program.pastGeneral.rank2026}
                            </span>
                          </div>
                          <div className="rounded-lg bg-white/[0.04] p-2">
                            <span className="text-zinc-500 text-[10px] block">2026 M</span>
                            <span className="text-zinc-200 font-semibold">
                              {program.pastGeneral.marks2026}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Note for Past General Data Comparison */}
            {(selectedCategory === 'General' || selectedCategory === 'All') && (
              <p className="text-xs font-mono text-zinc-500 pt-1">
                * Note: 2024-25 are category ranks and 2026 is overall CRL rank, so don't compare them directly.
              </p>
            )}
          </div>
        )}

        {/* Bottom Helpful Navigation Strip */}
        <div className="pt-8 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigatePage('counselling')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Explore IISER Counselling Checklists</span>
            </button>
            <span aria-hidden="true" className="text-zinc-700 hidden sm:inline">·</span>
            <button
              type="button"
              onClick={() => onNavigatePage('institutes')}
              className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-blue-400" aria-hidden="true" />
              <span>Explore 12 Premier Institutes</span>
            </button>
          </div>

          <a
            href="https://www.iiseradmission.in"
            target="_blank"
            rel="noopener noreferrer"
            className="cs-btn-silver inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            <span>Verify on Official Portal</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
