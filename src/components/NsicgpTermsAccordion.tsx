import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const TERMS_ITEMS = [
  'This is a mentorship and guidance service only.',
  'Admission, selection, rank improvement, scholarships, internships, placements, or career outcomes cannot be guaranteed.',
  'All decisions regarding college selection, counselling choices, and career planning remain the responsibility of the student.',
  'Guidance provided is based on available information, personal experience, publicly available data, and individual discussions.',
  'Fees paid are for mentorship time, guidance materials, counselling support, and related resources provided through this package.',
  'Internship-related groups or opportunities are informational in nature and do not guarantee internship offers.',
  'The organizer reserves the right to update guidance if official counselling rules, admission policies, or seat matrices change.',
  'Due to the digital nature of the service and immediate access to guidance materials and mentorship resources, fees are generally non-refundable once access has been provided, except where required by applicable law.',
];

interface NsicgpTermsAccordionProps {
  compact?: boolean;
}

/**
 * Discreet, read-only collapsible Terms & Conditions + Disclaimer disclosure.
 * Intentionally low-key so it never pulls focus from the main program details.
 */
export function NsicgpTermsAccordion({ compact = false }: NsicgpTermsAccordionProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={compact ? 'pt-2' : 'pt-3'}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer underline underline-offset-4 decoration-zinc-700 hover:decoration-zinc-400"
      >
        <span>Terms &amp; Conditions</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="rounded-xl bg-[#0c0c0f] border border-white/[0.08] p-4 sm:p-5 space-y-4 text-xs text-zinc-400 leading-relaxed max-w-4xl">
            <div className="space-y-2">
              <p className="font-semibold text-zinc-200">Terms &amp; Conditions</p>
              <ol className="list-decimal list-inside space-y-1.5 text-zinc-400">
                {TERMS_ITEMS.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ol>
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-1.5">
              <p className="font-semibold text-zinc-200">Disclaimer</p>
              <p>
                This initiative is independently organized for student guidance and mentorship purposes.
              </p>
              <p>
                It is not affiliated with, endorsed by, or officially connected to IISERs, NISER, CEBS, NEST, the Department of Atomic Energy (DAE), or any government institution.
              </p>
              <p>
                The guidance provided represents personal opinions, analysis, and mentoring support and should not be considered official admission advice.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
