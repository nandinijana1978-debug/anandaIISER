import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { getAnalyticsConsent, setAnalyticsConsent, trackEvent } from '../services/analytics';

export function AnalyticsConsentBanner() {
  const [consent, setConsent] = useState(() => getAnalyticsConsent());

  if (consent !== 'unset') return null;

  const choose = (value: 'granted' | 'denied') => {
    setAnalyticsConsent(value);
    setConsent(value);
    if (value === 'granted') {
      void trackEvent('page_view', { page_title: document.title, page_location: window.location.hash || '#home' });
    }
  };

  return (
    <div
      role="region"
      aria-label="Analytics privacy notice"
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 rounded-2xl bg-[#111114]/95 backdrop-blur-xl border border-white/[0.14] p-4 shadow-2xl space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <span className="w-8 h-8 rounded-lg bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0 text-zinc-200">
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="font-display text-xs font-bold text-white">Privacy-friendly analytics</p>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Allow optional usage analytics so we know which free degree guides help students most. No passwords, emails, or payment details are ever tracked.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => choose('denied')}
          className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-zinc-300 cursor-pointer"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => choose('granted')}
          className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-[11px] font-semibold text-zinc-950 cursor-pointer"
        >
          Allow
        </button>
      </div>
    </div>
  );
}
