import { Calculator, Compass } from 'lucide-react';
import { PageId } from '../data/iatxPortalData';

interface DeciderRankPredictorButtonsProps {
  onNavigatePage: (page: PageId) => void;
  variant?: 'compact' | 'banner';
}

export function DeciderRankPredictorButtons({
  onNavigatePage,
  variant = 'compact',
}: DeciderRankPredictorButtonsProps) {
  if (variant === 'banner') {
    return (
      <div className="rounded-2xl bg-white/[0.04] border border-white/[0.12] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Compass className="w-4 h-4 text-emerald-400" />
            <span>IAT Counselling &amp; Admission Tools</span>
          </h3>
          <p className="text-xs text-zinc-400">
            Check your projected exam rank and build a personalized IISER choice-filling preference order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigatePage('rank-predictor')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-100 transition-colors cursor-pointer shadow-sm"
          >
            <Calculator className="w-3.5 h-3.5 text-zinc-700" />
            <span>IAT Rank Predictor</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('college-decider')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-bold hover:bg-zinc-100 transition-colors cursor-pointer shadow-sm"
          >
            <Compass className="w-3.5 h-3.5 text-emerald-600" />
            <span>College Decider</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onNavigatePage('rank-predictor')}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-[11.5px] font-bold hover:bg-zinc-100 transition-colors cursor-pointer shadow-sm"
      >
        <Calculator className="w-3.5 h-3.5 text-zinc-700" />
        <span>IAT Rank Predictor</span>
      </button>
      <button
        type="button"
        onClick={() => onNavigatePage('college-decider')}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 text-[11.5px] font-bold hover:bg-zinc-100 transition-colors cursor-pointer shadow-sm"
      >
        <Compass className="w-3.5 h-3.5 text-emerald-600" />
        <span>College Decider</span>
      </button>
    </div>
  );
}
