import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Filter,
  FlaskConical,
  GraduationCap,
  Home,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import { BRAND_INFO, PageId } from '../data/iatxPortalData';
import {
  ACADEMIC_DOMAINS,
  computeAvailabilityStatus,
  formatInternshipDate,
  getOrganizationMonogram,
  INTERNSHIP_HUNT_DISCLAIMER,
  isPubliclyActiveInternship,
  isValidHttpsUrl,
  loadActiveOrganizationLogos,
  loadPublicInternships,
  type AvailabilityStatus,
  type InternshipCategory,
  type InternshipMode,
  type InternshipRecord,
  type OrganizationLogoRecord,
  type StipendType,
} from '../services/internships';
import { THEME_CLASSES } from '../theme/cardTheme';

interface InternshipHuntPageProps {
  onNavigatePage: (page: PageId) => void;
}

type SortOption =
  | 'newest'
  | 'oldest'
  | 'deadline_soon'
  | 'deadline_far'
  | 'org_alpha';

type EligibilityFilter =
  | 'all'
  | 'ug'
  | 'bsms'
  | 'pg'
  | 'phd'
  | 'graduate';

const ELIGIBILITY_OPTIONS: { id: EligibilityFilter; label: string; keywords: string[] }[] = [
  { id: 'all', label: 'All Levels', keywords: [] },
  {
    id: 'ug',
    label: 'Undergraduate (UG / B.Sc / B.Tech)',
    keywords: ['ug', 'undergraduate', 'b.sc', 'bsc', 'b.tech', 'btech', 'bachelor', '2nd year', '3rd year'],
  },
  {
    id: 'bsms',
    label: 'BS-MS / Integrated',
    keywords: ['bs-ms', 'bsms', 'integrated', 'iiser', 'niser'],
  },
  {
    id: 'pg',
    label: "Master's (PG / M.Sc / M.Tech)",
    keywords: ['pg', 'postgraduate', 'master', 'm.sc', 'msc', 'm.tech', 'mtech'],
  },
  {
    id: 'phd',
    label: 'PhD / Research Scholar',
    keywords: ['phd', 'ph.d', 'doctoral', 'research scholar', 'jrf'],
  },
  {
    id: 'graduate',
    label: 'Final Year / Recent Graduate',
    keywords: ['final year', 'recent grad', 'graduate', 'fresh'],
  },
];

interface TopIitLogo {
  id: string;
  name: string;
  short: string;
  domain: string;
  logoUrl: string;
}

const TOP_IIT_LOGOS: TopIitLogo[] = [
  {
    id: 'iitb',
    name: 'IIT Bombay',
    short: 'IITB',
    domain: 'iitb.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/1/1d/Indian_Institute_of_Technology_Bombay_Logo.svg',
  },
  {
    id: 'iitd',
    name: 'IIT Delhi',
    short: 'IITD',
    domain: 'iitd.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/f/fd/Indian_Institute_of_Technology_Delhi_Logo.svg',
  },
  {
    id: 'iitm',
    name: 'IIT Madras',
    short: 'IITM',
    domain: 'iitm.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/6/69/IIT_Madras_Logo.svg',
  },
  {
    id: 'iitk',
    name: 'IIT Kanpur',
    short: 'IITK',
    domain: 'iitk.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/a/a3/IIT_Kanpur_Logo.svg',
  },
  {
    id: 'iitkgp',
    name: 'IIT Kharagpur',
    short: 'KGP',
    domain: 'iitkgp.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/1/1c/IIT_Kharagpur_Logo.svg',
  },
  {
    id: 'iitr',
    name: 'IIT Roorkee',
    short: 'IITR',
    domain: 'iitr.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/2/2d/Indian_Institute_of_Technology_Roorkee_Logo.svg',
  },
  {
    id: 'iitg',
    name: 'IIT Guwahati',
    short: 'IITG',
    domain: 'iitg.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/1/12/IIT_Guwahati_Logo.svg',
  },
  {
    id: 'iith',
    name: 'IIT Hyderabad',
    short: 'IITH',
    domain: 'iith.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/6/6e/IIT_Hyderabad.png',
  },
  {
    id: 'iitbhu',
    name: 'IIT (BHU) Varanasi',
    short: 'BHU',
    domain: 'iitbhu.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/3/36/IIT-BHU_Logo.svg',
  },
  {
    id: 'iiti',
    name: 'IIT Indore',
    short: 'IITI',
    domain: 'iiti.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/1/14/IITI_Logo.svg',
  },
  {
    id: 'iitgn',
    name: 'IIT Gandhinagar',
    short: 'IITGN',
    domain: 'iitgn.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/e/ef/Indian_Institute_of_Technology_Gandhinagar_Logo.svg',
  },
  {
    id: 'iitrpr',
    name: 'IIT Ropar',
    short: 'RPR',
    domain: 'iitrpr.ac.in',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/en/3/31/Indian_Institute_of_Technology_Ropar_logo.svg',
  },
];

function IitCircleAvatar({ iit, zIndex }: { iit: TopIitLogo; zIndex: number }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const candidates = [
    iit.logoUrl,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(iit.domain)}&sz=128`,
  ];

  return (
    <span
      style={{ zIndex }}
      title={iit.name}
      aria-label={iit.name}
      className="relative inline-flex items-center justify-center w-14 h-14 sm:w-[68px] sm:h-[68px] rounded-full bg-white ring-[2.5px] sm:ring-[3px] ring-[#07091b] overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 hover:!z-30 p-1.5 sm:p-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
    >
      {srcIdx < candidates.length ? (
        <img
          src={candidates[srcIdx]}
          alt={`${iit.name} logo`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setSrcIdx((prev) => prev + 1)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[11px] sm:text-xs font-bold text-[#09090b] tracking-tight select-none">
          {iit.short}
        </span>
      )}
    </span>
  );
}

export function OrganizationLogoBadge({
  organization,
  fallbackName = 'Organization',
  size = 'card',
}: {
  organization?: OrganizationLogoRecord | null;
  fallbackName?: string;
  size?: 'card' | 'modal' | 'sm';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const logoUrl = organization?.logoUrl?.trim() || '';

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const monogram = getOrganizationMonogram(
    organization?.organizationName || fallbackName,
    organization?.shortName
  );

  const boxClass =
    size === 'modal'
      ? 'w-14 h-14 sm:w-16 sm:h-16 rounded-xl p-2'
      : size === 'sm'
        ? 'w-9 h-9 rounded-lg p-1'
        : 'w-11 h-11 rounded-lg p-1.5';

  const hasValidLogo = Boolean(logoUrl) && isValidHttpsUrl(logoUrl) && !imgFailed;

  return (
    <div
      className={`${boxClass} ${
        hasValidLogo ? 'bg-white/95 border-white/15' : 'bg-zinc-900 border-white/15'
      } border flex items-center justify-center shrink-0 overflow-hidden shadow-sm`}
    >
      {hasValidLogo ? (
        <img
          src={logoUrl}
          alt={`${organization?.organizationName || fallbackName} logo`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="font-display text-[11px] font-extrabold tracking-tight text-zinc-200 select-none">
          {monogram}
        </span>
      )}
    </div>
  );
}

function getAvailabilityBadgeStyle(status: AvailabilityStatus): string {
  switch (status) {
    case 'Open':
      return 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300';
    case 'Closing Soon':
      return 'bg-amber-500/15 border-amber-400/40 text-amber-200';
    case 'Upcoming':
      return 'bg-sky-500/15 border-sky-400/35 text-sky-200';
    case 'Expired':
      return 'bg-red-500/15 border-red-400/35 text-red-200';
  }
}

export function formatStipendDisplay(item: Pick<InternshipRecord, 'stipendType' | 'stipendAmount'>): string {
  if (item.stipendType === 'Paid') {
    return item.stipendAmount.trim() ? item.stipendAmount.trim() : 'Paid (Amount not specified)';
  }
  if (item.stipendType === 'Unpaid') {
    return 'Unpaid';
  }
  return 'Not specified';
}

export function InternshipDetailModal({
  internship,
  organization,
  onClose,
  isPreview = false,
}: {
  internship: InternshipRecord;
  organization?: OrganizationLogoRecord | null;
  onClose: () => void;
  isPreview?: boolean;
}) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const availability = computeAvailabilityStatus(internship);
  const orgName = organization?.organizationName || 'Organization Not Assigned';
  const orgShort = organization?.shortName || '';
  const safeApplyUrl = isValidHttpsUrl(internship.applicationUrl) ? internship.applicationUrl : '';
  const safeOrgSite =
    organization?.officialWebsite && isValidHttpsUrl(organization.officialWebsite)
      ? organization.officialWebsite
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="internship-detail-modal-title"
      onClick={onClose}
    >
      <div
        className={`${THEME_CLASSES.instituteSubtleCard} inst-card-purple-bottom w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative z-10 p-4 sm:p-6 border-b border-white/[0.1] flex items-start justify-between gap-3 sm:gap-4">
          <div className="flex items-start gap-3 sm:gap-4 min-w-0">
            <OrganizationLogoBadge
              organization={organization}
              fallbackName={orgName}
              size="modal"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {isPreview && (
                  <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 font-mono text-[10px] font-semibold">
                    ADMIN PREVIEW
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.14] font-mono text-[10.5px] font-semibold text-zinc-200">
                  {internship.internshipCategory === 'Research' ? (
                    <FlaskConical className="w-3 h-3 text-purple-300" aria-hidden="true" />
                  ) : (
                    <Building2 className="w-3 h-3 text-sky-300" aria-hidden="true" />
                  )}
                  <span>{internship.internshipCategory} Internship</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border font-mono text-[10.5px] font-semibold ${getAvailabilityBadgeStyle(
                    availability
                  )}`}
                >
                  {availability}
                </span>
              </div>

              <h2
                id="internship-detail-modal-title"
                className="font-display text-lg sm:text-2xl font-bold text-white leading-snug tracking-tight break-words"
              >
                {internship.title || 'Untitled Internship'}
              </h2>

              <p className="text-xs sm:text-[13px] text-zinc-300 font-medium break-words">
                {orgName}
                {orgShort && orgShort !== orgName ? ` (${orgShort})` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close internship details"
            className="w-9 h-9 rounded-full border border-white/[0.16] bg-white/[0.06] hover:bg-white/[0.14] text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="relative z-10 p-4 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {/* Structured Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Briefcase className="w-3 h-3" aria-hidden="true" />
                <span>Role / Position</span>
              </span>
              <p className="text-white font-medium break-words">
                {internship.role.trim() || 'Not specified'}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <UserCheck className="w-3 h-3" aria-hidden="true" />
                <span>Mentor / Instructor / Lead</span>
              </span>
              <p className="text-white font-medium break-words">
                {internship.mentorName.trim() || 'Not specified'}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Wallet className="w-3 h-3" aria-hidden="true" />
                <span>Stipend</span>
              </span>
              <p className="text-white font-medium break-words">
                {formatStipendDisplay(internship)}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>Duration</span>
              </span>
              <p className="text-white font-medium break-words">
                {internship.duration.trim() || 'Not specified'}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                <span>Mode &amp; Location</span>
              </span>
              <p className="text-white font-medium break-words">
                {internship.mode} · {internship.location.trim() || 'Not specified'}
              </p>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 space-y-0.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Calendar className="w-3 h-3" aria-hidden="true" />
                <span>Application Timeline</span>
              </span>
              <p className="text-white font-medium break-words">
                Deadline: {formatInternshipDate(internship.applicationDeadline, 'Not specified')}
              </p>
              {internship.applicationOpenDate && (
                <p className="text-[11px] text-zinc-400">
                  Opens: {formatInternshipDate(internship.applicationOpenDate)}
                </p>
              )}
            </div>
          </div>

          {/* Academic Domains */}
          <div className="space-y-2">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">
              Subjects / Academic Domains
            </h3>
            {internship.subjects.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {internship.subjects.map((subj) => (
                  <span
                    key={subj}
                    className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11.5px] font-medium text-zinc-200"
                  >
                    {subj}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-zinc-400">Not specified</p>
            )}
          </div>

          {/* Eligibility */}
          <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] p-3.5 sm:p-4 space-y-1.5">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400 flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Eligibility Criteria</span>
            </h3>
            <p className="text-[13px] text-zinc-200 leading-relaxed whitespace-pre-line break-words">
              {internship.eligibility.trim() || 'Not specified'}
            </p>
          </div>

          {/* Full Description */}
          <div className="space-y-1.5">
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-zinc-400">
              About This Opportunity
            </h3>
            <p className="text-[13.5px] text-zinc-200 leading-relaxed whitespace-pre-line break-words">
              {internship.description.trim() || 'Not specified'}
            </p>
          </div>

          {/* Dates & Official Note */}
          <div className="rounded-xl bg-black/35 border border-white/[0.08] p-3.5 text-[11.5px] text-zinc-400 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span>Listed: {formatInternshipDate(internship.listingDate, 'Today')}</span>
              <span>
                Last Updated: {formatInternshipDate(internship.lastUpdated, 'Today')}
              </span>
            </div>
            <p className="leading-relaxed text-zinc-400">
              Applications are submitted externally on the official organization portal. IATX Edge™ does not collect resumes or process selections.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10 px-4 sm:px-6 py-3.5 sm:py-4 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-2.5">
          {safeOrgSite ? (
            <a
              href={safeOrgSite}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono text-zinc-400 hover:text-white underline underline-offset-2 truncate max-w-[200px]"
            >
              Organization Portal
            </a>
          ) : (
            <span className="text-xs font-mono text-zinc-500">Official external portal</span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-white/[0.14] text-xs font-medium text-zinc-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer min-h-[40px]"
            >
              Close
            </button>
            {safeApplyUrl ? (
              <a
                href={safeApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="halftone-cta-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold min-h-[40px] shrink-0"
              >
                <span>Apply Officially</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/[0.12] text-xs text-zinc-400">
                Official URL missing
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function InternshipCard({
  internship,
  organization,
  onOpenDetail,
}: {
  internship: InternshipRecord;
  organization?: OrganizationLogoRecord | null;
  onOpenDetail: () => void;
  highlightAlt?: boolean;
}) {
  const availability = computeAvailabilityStatus(internship);
  const orgName = organization?.organizationName || 'Organization Not Assigned';
  const safeApplyUrl = isValidHttpsUrl(internship.applicationUrl) ? internship.applicationUrl : '';
  const isResearch = internship.internshipCategory === 'Research';

  return (
    <article
      onClick={onOpenDetail}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${internship.title} at ${orgName}`}
      className={`group flex flex-col justify-between gap-3.5 p-4 sm:p-5 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white font-sans ${
        isResearch
          ? 'cs-card-studio cs-card-studio-interactive'
          : 'cs-card-obsidian cs-card-obsidian-interactive'
      }`}
    >
      <div className="relative z-10 flex flex-col gap-3 flex-1 min-w-0">
        {/* Top Row: Org Logo + Org Name + Status Badges */}
        <div className="flex items-start gap-3 min-w-0">
          <OrganizationLogoBadge organization={organization} fallbackName={orgName} />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${
                  isResearch
                    ? 'bg-indigo-500/20 border-indigo-200/30 text-indigo-100'
                    : 'bg-white/[0.08] border-white/[0.14] text-zinc-200'
                }`}
              >
                {isResearch ? (
                  <FlaskConical className="w-2.5 h-2.5 text-indigo-200" aria-hidden="true" />
                ) : (
                  <Building2 className="w-2.5 h-2.5 text-zinc-300" aria-hidden="true" />
                )}
                <span>{isResearch ? 'Research' : 'Industry'}</span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full border font-mono text-[10px] font-semibold ${getAvailabilityBadgeStyle(
                  availability
                )}`}
              >
                {availability}
              </span>
            </div>

            <p
              className={`text-xs font-medium truncate ${
                isResearch ? 'text-indigo-100/85' : 'text-zinc-400'
              }`}
            >
              {orgName}
            </p>
            <h2 className="font-sans text-[17px] sm:text-[18px] font-extrabold text-white leading-[1.16] tracking-[-0.03em] line-clamp-2 break-words">
              {internship.title}
            </h2>
          </div>
        </div>

        {/* Role + Mentor */}
        <div
          className={`grid grid-cols-1 gap-1 text-[11.5px] rounded-xl p-2.5 border ${
            isResearch
              ? 'bg-black/30 border-indigo-200/15 text-indigo-100/90'
              : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'
          }`}
        >
          <p className="truncate">
            <span className={isResearch ? 'text-indigo-200/65' : 'text-zinc-500'}>Role:</span>{' '}
            <span className="text-white font-semibold">
              {internship.role.trim() || 'Not specified'}
            </span>
          </p>
          {internship.mentorName.trim() && (
            <p className="truncate">
              <span className={isResearch ? 'text-indigo-200/65' : 'text-zinc-500'}>Mentor:</span>{' '}
              <span className={isResearch ? 'text-indigo-100' : 'text-zinc-200'}>
                {internship.mentorName}
              </span>
            </p>
          )}
        </div>

        {/* Academic Domains */}
        <div className="flex flex-wrap gap-1.5">
          {(internship.subjects.length > 0 ? internship.subjects : ['Not specified'])
            .slice(0, 3)
            .map((subj) => (
              <span
                key={subj}
                className={`px-2 py-0.5 rounded-full border text-[10.5px] max-w-full truncate ${
                  isResearch
                    ? 'bg-indigo-400/15 border-indigo-200/20 text-indigo-100/90'
                    : 'bg-white/[0.06] border-white/[0.11] text-zinc-300'
                }`}
              >
                {subj}
              </span>
            ))}
          {internship.subjects.length > 3 && (
            <span
              className={`px-2 py-0.5 rounded-full border text-[10.5px] ${
                isResearch
                  ? 'bg-indigo-400/10 border-indigo-200/15 text-indigo-200/75'
                  : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
              }`}
            >
              +{internship.subjects.length - 3} more
            </span>
          )}
        </div>

        {/* Short Description */}
        <p
          className={`text-[12px] leading-snug line-clamp-2 break-words ${
            isResearch ? 'text-indigo-100/75' : 'text-zinc-400'
          }`}
        >
          {internship.description.trim() || 'Not specified'}
        </p>

        {/* Key Specs Grid */}
        <div
          className={`grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-[11px] mt-auto ${
            isResearch ? 'text-indigo-100/85' : 'text-zinc-300'
          }`}
        >
          <p className="truncate" title={internship.eligibility || 'Not specified'}>
            <span className={isResearch ? 'text-indigo-200/60' : 'text-zinc-500'}>Eligibility:</span>{' '}
            <span>{internship.eligibility.trim() || 'Not specified'}</span>
          </p>
          <p className="truncate">
            <span className={isResearch ? 'text-indigo-200/60' : 'text-zinc-500'}>Duration:</span>{' '}
            <span>{internship.duration.trim() || 'Not specified'}</span>
          </p>
          <p className="truncate">
            <span className={isResearch ? 'text-indigo-200/60' : 'text-zinc-500'}>Stipend:</span>{' '}
            <span
              className={
                internship.stipendType === 'Paid' ? 'text-emerald-300 font-semibold' : ''
              }
            >
              {formatStipendDisplay(internship)}
            </span>
          </p>
          <p className="truncate">
            <span className={isResearch ? 'text-indigo-200/60' : 'text-zinc-500'}>Mode:</span>{' '}
            <span>
              {internship.mode}
              {internship.location.trim() ? ` · ${internship.location.trim()}` : ''}
            </span>
          </p>
          <p
            className={`truncate font-mono text-[10.5px] ${
              isResearch ? 'text-indigo-200/75' : 'text-zinc-400'
            }`}
          >
            Deadline: {formatInternshipDate(internship.applicationDeadline, 'Not specified')}
          </p>
          <p
            className={`truncate font-mono text-[10.5px] ${
              isResearch ? 'text-indigo-200/55' : 'text-zinc-500'
            }`}
          >
            Listed: {formatInternshipDate(internship.listingDate, 'Not specified')}
          </p>
        </div>
      </div>

      {/* Footer Actions (Crisp metallic silver-white primary CTA matching reference) */}
      <div className="relative z-10 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetail();
          }}
          className={`px-3 py-1.5 rounded-lg border text-[11.5px] font-semibold transition-colors cursor-pointer min-h-[36px] ${
            isResearch
              ? 'bg-white/[0.08] hover:bg-white/[0.16] border-indigo-200/25 text-white'
              : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/[0.14] text-white'
          }`}
        >
          View Details
        </button>

        {safeApplyUrl ? (
          <a
            href={safeApplyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="cs-btn-silver inline-flex items-center gap-1 px-3.5 py-1.5 text-[11.5px] font-semibold tracking-tight shrink-0 min-h-[36px]"
          >
            <span>Apply Officially</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#09090b] shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <span className="text-[11px] text-zinc-500 font-mono">Portal Unavailable</span>
        )}
      </div>
    </article>
  );
}

export function InternshipHuntPage({ onNavigatePage }: InternshipHuntPageProps) {
  const [internships, setInternships] = useState<InternshipRecord[]>([]);
  const [orgMap, setOrgMap] = useState<Record<string, OrganizationLogoRecord>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Client-side search, filter, and sort state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | InternshipCategory>('all');
  const [domainFilter, setDomainFilter] = useState<string>('all');
  const [stipendFilter, setStipendFilter] = useState<'all' | StipendType>('all');
  const [modeFilter, setModeFilter] = useState<'all' | InternshipMode>('all');
  const [eligibilityFilter, setEligibilityFilter] = useState<EligibilityFilter>('all');
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [disclaimerExpanded, setDisclaimerExpanded] = useState(false);
  const [brandAvatarError, setBrandAvatarError] = useState(false);

  const [selectedInternship, setSelectedInternship] = useState<InternshipRecord | null>(null);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [items, orgs] = await Promise.all([
        loadPublicInternships(),
        loadActiveOrganizationLogos(),
      ]);
      const nextMap: Record<string, OrganizationLogoRecord> = {};
      for (const org of orgs) {
        nextMap[org.id] = org;
      }
      setOrgMap(nextMap);
      setInternships(items);
    } catch {
      setError('Unable to load curated internship opportunities right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDirectory();
  }, [fetchDirectory]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'all') count += 1;
    if (domainFilter !== 'all') count += 1;
    if (stipendFilter !== 'all') count += 1;
    if (modeFilter !== 'all') count += 1;
    if (eligibilityFilter !== 'all') count += 1;
    if (openOnly) count += 1;
    return count;
  }, [categoryFilter, domainFilter, stipendFilter, modeFilter, eligibilityFilter, openOnly]);

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setDomainFilter('all');
    setStipendFilter('all');
    setModeFilter('all');
    setEligibilityFilter('all');
    setOpenOnly(false);
    setSortBy('newest');
  };

  const filteredAndSorted = useMemo(() => {
    const nowMs = Date.now();
    const q = searchQuery.trim().toLowerCase();
    const eligConfig = ELIGIBILITY_OPTIONS.find((e) => e.id === eligibilityFilter);

    const filtered = internships.filter((item) => {
      if (!isPubliclyActiveInternship(item, nowMs)) return false;

      if (categoryFilter !== 'all' && item.internshipCategory !== categoryFilter) {
        return false;
      }
      if (domainFilter !== 'all' && !item.subjects.includes(domainFilter)) {
        return false;
      }
      if (stipendFilter !== 'all' && item.stipendType !== stipendFilter) {
        return false;
      }
      if (modeFilter !== 'all' && item.mode !== modeFilter) {
        return false;
      }

      const availability = computeAvailabilityStatus(item, nowMs);
      if (openOnly && availability !== 'Open' && availability !== 'Closing Soon') {
        return false;
      }

      if (eligibilityFilter !== 'all' && eligConfig) {
        const eligText = item.eligibility.toLowerCase();
        if (!eligConfig.keywords.some((kw) => eligText.includes(kw))) {
          return false;
        }
      }

      if (q) {
        const org = orgMap[item.organizationId];
        const haystack = [
          item.title,
          item.role,
          item.mentorName,
          item.description,
          item.location,
          item.eligibility,
          ...item.subjects,
          org?.organizationName || '',
          org?.shortName || '',
          ...(org?.aliases || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'newest') {
        return (b.listingDate?.toMillis() ?? 0) - (a.listingDate?.toMillis() ?? 0);
      }
      if (sortBy === 'oldest') {
        return (a.listingDate?.toMillis() ?? 0) - (b.listingDate?.toMillis() ?? 0);
      }
      if (sortBy === 'deadline_soon') {
        const da = a.applicationDeadline?.toMillis() ?? Number.MAX_SAFE_INTEGER;
        const db = b.applicationDeadline?.toMillis() ?? Number.MAX_SAFE_INTEGER;
        return da - db;
      }
      if (sortBy === 'deadline_far') {
        const da = a.applicationDeadline?.toMillis() ?? -1;
        const db = b.applicationDeadline?.toMillis() ?? -1;
        return db - da;
      }
      const orgA = orgMap[a.organizationId]?.organizationName || '';
      const orgB = orgMap[b.organizationId]?.organizationName || '';
      return orgA.localeCompare(orgB);
    });

    return sorted;
  }, [
    internships,
    orgMap,
    searchQuery,
    categoryFilter,
    domainFilter,
    stipendFilter,
    modeFilter,
    eligibilityFilter,
    openOnly,
    sortBy,
  ]);

  const counts = useMemo(() => {
    const nowMs = Date.now();
    let research = 0;
    let company = 0;
    let openNow = 0;
    for (const item of internships) {
      if (!isPubliclyActiveInternship(item, nowMs)) continue;
      if (item.internshipCategory === 'Research') research += 1;
      else company += 1;
      const st = computeAvailabilityStatus(item, nowMs);
      if (st === 'Open' || st === 'Closing Soon') openNow += 1;
    }
    return { total: research + company, research, company, openNow };
  }, [internships]);

  const scrollToDirectory = (onlyOpen?: boolean) => {
    if (onlyOpen) {
      setCategoryFilter('all');
      setOpenOnly(true);
    }
    const el = document.getElementById('internship-directory');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#06070c] text-[#FAFAFA]">
      {/* Entrance Hero — Deep Midnight Indigo + Electric Violet-Blue Halftone Glow */}
      <section className="relative overflow-hidden bg-[#04050e] pt-10 pb-24 sm:pt-14 sm:pb-28 lg:pt-16 lg:pb-32">
        {/* Electric Indigo / Violet-Blue Horizon Glow (exact reference glow palette) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(95% 65% at 50% 96%, rgba(99, 102, 241, 0.72) 0%, rgba(79, 70, 229, 0.56) 32%, rgba(67, 56, 202, 0.24) 58%, rgba(4, 5, 14, 0) 82%), radial-gradient(62% 52% at 24% 88%, rgba(124, 58, 237, 0.52) 0%, rgba(79, 70, 229, 0.16) 52%, transparent 78%), radial-gradient(60% 48% at 78% 88%, rgba(59, 130, 246, 0.42) 0%, rgba(30, 64, 175, 0.14) 52%, transparent 78%), linear-gradient(180deg, #04050e 0%, #07091b 55%, #0c102e 100%)',
          }}
        />

        {/* Shimmering Halftone Pixel-Dot Grid across the Horizon Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-85"
          style={{
            backgroundImage: 'radial-gradient(rgba(224, 231, 255, 0.42) 1.25px, transparent 1.25px)',
            backgroundSize: '12px 12px',
            maskImage:
              'radial-gradient(92% 62% at 50% 86%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, transparent 82%)',
            WebkitMaskImage:
              'radial-gradient(92% 62% at 50% 86%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, transparent 82%)',
          }}
        />

        {/* Subtle Side Glow Spill for Continuity */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#06070c] via-transparent to-transparent"
        />

        {/* Centered Hero Content & Native IN-HUNT Branding */}
        <div className={`${THEME_CLASSES.container} relative z-10`}>
          <div className="max-w-3xl mx-auto text-center flex flex-col items-center space-y-5 sm:space-y-6">
            {/* Minimal White Brand Dart Emblem */}
            <div className="flex flex-col items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.14] backdrop-blur-md flex items-center justify-center shadow-[0_0_28px_rgba(129,140,248,0.45)]">
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 text-white"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M21.4 3.6a.75.75 0 0 0-.82-.16L2.9 11.1a.75.75 0 0 0 .06 1.39l6.72 2.24 2.24 6.72a.75.75 0 0 0 1.39.06l7.66-17.68a.75.75 0 0 0 .43-.23Z" />
                </svg>
              </div>
              <p className="font-mono text-[11px] sm:text-xs tracking-[0.14em] uppercase text-indigo-100/80">
                {BRAND_INFO.platformName}
                {BRAND_INFO.trademark} · {BRAND_INFO.byline}
              </p>
            </div>

            {/* Dominant Display Headline */}
            <div className="space-y-3 sm:space-y-4">
              <h1 className="font-display text-[38px] leading-[1.03] sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] text-white [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
                IN-HUNT
                <br />
                Internship Directory
              </h1>
              <p className="text-[14px] sm:text-[17px] text-indigo-100/85 max-w-xl mx-auto leading-relaxed">
                Understand Opportunities. Launch Research &amp; Tech Careers — curated by{' '}
                <span className="text-white font-semibold">
                  {BRAND_INFO.platformName}
                  {BRAND_INFO.trademark}
                </span>{' '}
                {BRAND_INFO.byline}.
              </p>
            </div>

            {/* Centered Frosted Glass Pill CTA + Overlapping Circular IIT Logos Stack */}
            <div className="pt-1 flex flex-col items-center justify-center gap-4 w-full">
              <button
                type="button"
                onClick={() => scrollToDirectory(false)}
                className="group inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.24] text-sm sm:text-[15px] font-medium text-white backdrop-blur-xl shadow-[0_10px_36px_rgba(67,56,202,0.5),inset_0_1px_0_rgba(255,255,255,0.34)] transition-all cursor-pointer min-h-[46px] whitespace-nowrap"
              >
                <span>Explore IN-HUNT</span>
                <ArrowRight
                  className="w-4 h-4 text-indigo-100 group-hover:translate-x-0.5 transition-transform shrink-0"
                  aria-hidden="true"
                />
              </button>

              {/* Stacked Overlapping Circular IIT Logos (Reference: College Space degree cards) */}
              <div className="flex flex-col items-center gap-2.5 max-w-full">
                <div
                  className="flex flex-wrap md:flex-nowrap items-center justify-center -space-x-2.5 sm:-space-x-3.5 gap-y-2 py-2 px-3 max-w-full"
                  aria-label="Top IITs and research internship institutes"
                >
                  {TOP_IIT_LOGOS.map((iit, idx) => (
                    <IitCircleAvatar
                      key={iit.id}
                      iit={iit}
                      zIndex={TOP_IIT_LOGOS.length - idx}
                    />
                  ))}
                </div>
                <p className="font-mono text-[10.5px] sm:text-[11px] tracking-[0.06em] text-indigo-100/75">
                  IITs, IISERs, IISc &amp; Leading Tech Internships
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Frosted Outer Glassmorphism Bezel + Dark Workspace Shell (Filters Left + Cards Inside) */}
      <section
        id="internship-directory"
        className="w-full max-w-[1280px] mx-auto px-3 sm:px-8 lg:px-10 -mt-12 sm:-mt-20 pb-10 sm:pb-16 relative z-20"
      >
        <div className="rounded-[20px] sm:rounded-[28px] p-1.5 sm:p-3 bg-gradient-to-b from-white/[0.18] via-white/[0.07] to-white/[0.03] border border-white/[0.24] backdrop-blur-2xl shadow-[0_-22px_70px_-14px_rgba(99,102,241,0.58),0_28px_70px_-20px_rgba(0,0,0,0.95)]">
          <div className="rounded-[15px] sm:rounded-[20px] bg-[#0a0b10]/95 border border-white/[0.09] overflow-hidden flex flex-col lg:flex-row min-h-[460px] lg:min-h-[640px]">
            {/* Left Sidebar Rail: Branding + Search + Simple Filters */}
            <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#08090e]/95 p-3.5 sm:p-5 flex flex-col justify-between gap-3.5 lg:gap-4">
              <div className="space-y-3 lg:space-y-4">
                {/* Product Brand Lockup with Creator Face Image */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-zinc-900 border border-white/25 overflow-hidden flex items-center justify-center text-white shadow-[0_0_20px_rgba(99,102,241,0.35)] shrink-0">
                      {!brandAvatarError ? (
                        <img
                          src={CHANNEL.portraitUrl}
                          alt={`${CHANNEL.creatorName} portrait`}
                          referrerPolicy="no-referrer"
                          onError={() => setBrandAvatarError(true)}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-display text-xs font-bold text-white">AJ</span>
                      )}
                    </span>
                    <div className="min-w-0 leading-tight">
                      <p className="font-display text-sm font-bold text-white tracking-tight truncate">
                        IN-HUNT
                      </p>
                      <p className="font-mono text-[9.5px] text-indigo-200/70 truncate">
                        {BRAND_INFO.platformName}
                        {BRAND_INFO.trademark} · {BRAND_INFO.byline}
                      </p>
                    </div>
                  </div>

                  {/* Mobile quick Filter & Refresh triggers */}
                  <div className="flex items-center gap-1.5 lg:hidden shrink-0">
                    <button
                      type="button"
                      onClick={() => void fetchDirectory()}
                      disabled={loading}
                      aria-label="Refresh listings"
                      className="w-10 h-10 rounded-xl bg-white/[0.05] active:bg-white/[0.12] border border-white/[0.1] text-zinc-200 flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen((prev) => !prev)}
                      aria-expanded={mobileFiltersOpen}
                      className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        mobileFiltersOpen || activeFilterCount > 0
                          ? 'bg-indigo-500/25 border-indigo-400/55 text-white'
                          : 'bg-white/[0.05] border-white/[0.1] text-zinc-200'
                      }`}
                    >
                      <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Filters</span>
                      {activeFilterCount > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-400 text-[#09090b] font-mono text-[10px] font-bold tabular-nums">
                          {activeFilterCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search
                    className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search org, mentor, domain..."
                    aria-label="Search internships"
                    className="w-full pl-9 lg:pl-8 pr-9 py-2 rounded-xl bg-white/[0.04] border border-white/[0.09] text-[13px] lg:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="hidden lg:inline-flex items-center justify-center w-5 h-5 rounded bg-white/[0.06] border border-white/[0.08] font-mono text-[10px] text-zinc-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none"
                    >
                      /
                    </span>
                  )}
                </div>

                {/* Filter Controls: Clean Mobile Sheet Drawer (< lg) / Permanent Left Sidebar (lg+) */}
                <div
                  className={`${
                    mobileFiltersOpen ? 'grid' : 'hidden lg:grid'
                  } grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5 lg:gap-2 p-3 lg:p-0 lg:pt-2 rounded-2xl lg:rounded-none bg-[#0d0f17]/95 lg:bg-transparent border border-white/[0.1] lg:border-0 lg:border-t lg:border-white/[0.07]`}
                >
                  <div className="flex items-center justify-between sm:col-span-2 lg:col-span-1">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 lg:text-zinc-500">
                      Refine Results
                    </p>
                    {activeFilterCount > 0 && (
                      <span className="lg:hidden font-mono text-[10px] text-indigo-300">
                        {activeFilterCount} active
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Academic Domain
                    </label>
                    <select
                      aria-label="Filter by academic domain"
                      value={domainFilter}
                      onChange={(e) => setDomainFilter(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/[0.12] lg:border-white/[0.11] text-[13px] lg:text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                    >
                      <option value="all">All Academic Domains</option>
                      {ACADEMIC_DOMAINS.map((dom) => (
                        <option key={dom} value={dom}>
                          {dom}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Stipend
                    </label>
                    <select
                      aria-label="Filter by stipend"
                      value={stipendFilter}
                      onChange={(e) => setStipendFilter(e.target.value as 'all' | StipendType)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/[0.12] lg:border-white/[0.11] text-[13px] lg:text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                    >
                      <option value="all">All Stipend Types</option>
                      <option value="Paid">Paid</option>
                      <option value="Unpaid">Unpaid</option>
                      <option value="Not specified">Not specified</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Work Mode
                    </label>
                    <select
                      aria-label="Filter by mode"
                      value={modeFilter}
                      onChange={(e) => setModeFilter(e.target.value as 'all' | InternshipMode)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/[0.12] lg:border-white/[0.11] text-[13px] lg:text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                    >
                      <option value="all">All Modes (Online/Offline/Hybrid)</option>
                      <option value="Online">Online</option>
                      <option value="Offline">Offline</option>
                      <option value="Hybrid">Hybrid</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Eligibility Level
                    </label>
                    <select
                      aria-label="Filter by eligibility level"
                      value={eligibilityFilter}
                      onChange={(e) => setEligibilityFilter(e.target.value as EligibilityFilter)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/[0.12] lg:border-white/[0.11] text-[13px] lg:text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                    >
                      {ELIGIBILITY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-2 lg:col-span-1">
                    <label className="lg:hidden block font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                      Sort By
                    </label>
                    <select
                      aria-label="Sort internships"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/[0.12] lg:border-white/[0.11] text-[13px] lg:text-xs text-zinc-200 focus:outline-none focus:border-indigo-400/60 min-h-[42px] lg:min-h-[38px]"
                    >
                      <option value="newest">Sort: Newest First</option>
                      <option value="oldest">Sort: Oldest First</option>
                      <option value="deadline_soon">Sort: Deadline Approaching</option>
                      <option value="deadline_far">Sort: Deadline Farthest Away</option>
                      <option value="org_alpha">Sort: Organization (A–Z)</option>
                    </select>
                  </div>

                  {/* Mobile Filter Drawer Footer Actions */}
                  <div className="flex lg:hidden items-center gap-2 sm:col-span-2 pt-1">
                    {(activeFilterCount > 0 || searchQuery) && (
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-xs font-semibold text-indigo-100 cursor-pointer min-h-[40px]"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen(false)}
                      className="flex-1 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold cursor-pointer min-h-[40px]"
                    >
                      Done
                    </button>
                  </div>

                  {/* Desktop Sidebar Reset Button */}
                  {(activeFilterCount > 0 || searchQuery) && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="hidden lg:inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-xs font-semibold text-indigo-100 hover:bg-indigo-500/25 transition-colors cursor-pointer min-h-[38px]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset Filters</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Bottom Desktop Sidebar Link */}
              <div className="hidden lg:flex flex-col gap-2 pt-3 border-t border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => onNavigatePage('institutes')}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer min-h-[38px]"
                >
                  <span className="inline-flex items-center gap-2">
                    <GraduationCap className="w-3.5 h-3.5 text-indigo-300" aria-hidden="true" />
                    <span>12 Research Campuses</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                </button>
              </div>
            </aside>

            {/* Right Main Workspace Content (Simple Header + Disclaimer + Listings Grid Inside Box) */}
            <div className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-6 space-y-3.5 lg:space-y-5 flex flex-col">
              {/* Top Breadcrumb & Actions Bar (Desktop Only to avoid redundant mobile vertical stack) */}
              <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
                <div className="flex items-center gap-1.5 text-[11.5px] font-mono text-zinc-400 min-w-0">
                  <Home className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
                  <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {BRAND_INFO.platformName}
                    {BRAND_INFO.trademark}
                  </span>
                  <ChevronRight className="w-3 h-3 text-zinc-600 shrink-0" aria-hidden="true" />
                  <span className="text-zinc-100 font-semibold">IN-HUNT</span>
                </div>

                <div className="flex items-center gap-2">
                  {(activeFilterCount > 0 || searchQuery) && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 border border-indigo-400/35 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void fetchDirectory()}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Simple Welcome Header */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-[17px] sm:text-xl font-semibold text-white tracking-tight">
                      Welcome to IN-HUNT Workspace
                    </h2>
                    <button
                      type="button"
                      onClick={() => onNavigatePage('institutes')}
                      className="lg:hidden shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] border border-white/[0.11] text-[11px] font-medium text-zinc-200 cursor-pointer"
                    >
                      <span>12 Campuses</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-[11.5px] sm:text-xs text-zinc-400 mt-0.5 leading-snug">
                    Curated by {BRAND_INFO.platformName}
                    {BRAND_INFO.trademark} {BRAND_INFO.byline} — browse verified opportunities and apply on official portals.
                  </p>
                </div>
              </div>

              {/* Clean Top Directory Tabs Inside Workspace Box (2x2 balanced grid on mobile, inline row on sm+/desktop) */}
              <div
                role="tablist"
                aria-label="Internship categories"
                className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:overflow-x-auto sm:no-scrollbar pb-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'all' && !openOnly}
                  onClick={() => {
                    setCategoryFilter('all');
                    setOpenOnly(false);
                  }}
                  className={`inline-flex items-center justify-between sm:justify-start gap-2 px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg text-[11.5px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] sm:min-h-[36px] ${
                    categoryFilter === 'all' && !openOnly
                      ? 'bg-white/[0.12] border border-white/[0.22] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'bg-white/[0.03] border border-white/[0.07] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="truncate">All Internships</span>
                  <span className="font-mono text-[10.5px] text-zinc-400 tabular-nums shrink-0">
                    {counts.total}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'Research' && !openOnly}
                  onClick={() => {
                    setCategoryFilter('Research');
                    setOpenOnly(false);
                  }}
                  className={`inline-flex items-center justify-between sm:justify-start gap-2 px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg text-[11.5px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] sm:min-h-[36px] ${
                    categoryFilter === 'Research' && !openOnly
                      ? 'bg-white/[0.12] border border-white/[0.22] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'bg-white/[0.03] border border-white/[0.07] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="truncate">Research Internships</span>
                  <span className="font-mono text-[10.5px] text-zinc-400 tabular-nums shrink-0">
                    {counts.research}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === 'Company' && !openOnly}
                  onClick={() => {
                    setCategoryFilter('Company');
                    setOpenOnly(false);
                  }}
                  className={`inline-flex items-center justify-between sm:justify-start gap-2 px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg text-[11.5px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] sm:min-h-[36px] ${
                    categoryFilter === 'Company' && !openOnly
                      ? 'bg-white/[0.12] border border-white/[0.22] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'bg-white/[0.03] border border-white/[0.07] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="truncate">Industry Internships</span>
                  <span className="font-mono text-[10.5px] text-zinc-400 tabular-nums shrink-0">
                    {counts.company}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={openOnly}
                  onClick={() => {
                    setCategoryFilter('all');
                    setOpenOnly((prev) => !prev);
                  }}
                  className={`inline-flex items-center justify-between sm:justify-start gap-2 px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg text-[11.5px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer min-h-[40px] sm:min-h-[36px] ${
                    openOnly
                      ? 'bg-indigo-500/25 border border-indigo-400/45 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                      : 'bg-white/[0.03] border border-white/[0.07] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="truncate">Open Now</span>
                  <span className="font-mono text-[10.5px] text-emerald-300 tabular-nums shrink-0">
                    {counts.openNow}
                  </span>
                </button>
              </div>

              {/* Required Independent Discovery Disclaimer (Compact collapsible preview on < sm, full on sm+) */}
              <div className="rounded-xl bg-[#06070c]/85 border border-white/[0.08] px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-start gap-2 sm:gap-2.5 text-[11px] sm:text-[11.5px] text-zinc-400 leading-relaxed">
                <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-300/80 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className={disclaimerExpanded ? '' : 'line-clamp-2 sm:line-clamp-none'}>
                    {INTERNSHIP_HUNT_DISCLAIMER}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDisclaimerExpanded((prev) => !prev)}
                    className="sm:hidden mt-1 font-mono text-[10px] text-indigo-300 underline underline-offset-2 cursor-pointer"
                  >
                    {disclaimerExpanded ? 'Show less' : 'Read full disclaimer'}
                  </button>
                </div>
              </div>

              {/* Listings Grid Directly Inside Workspace Box */}
              <div className="flex-1 pt-0.5 sm:pt-1">
                {loading && internships.length === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                    {[1, 2, 3, 4, 5, 6].map((idx) => (
                      <div
                        key={idx}
                        className="h-72 rounded-2xl bg-white/[0.03] border border-white/[0.08] animate-pulse"
                      />
                    ))}
                  </div>
                ) : error ? (
                  <div className="rounded-2xl bg-[#111114] border border-red-400/25 p-5 sm:p-6 text-center space-y-3 max-w-lg mx-auto my-6 sm:my-8">
                    <p className="text-sm text-red-200">{error}</p>
                    <button
                      type="button"
                      onClick={() => void fetchDirectory()}
                      className="px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>
                ) : internships.length === 0 ? (
                  <div className={`${THEME_CLASSES.instituteSubtleCard} p-6 sm:p-10 text-center max-w-xl mx-auto my-6 sm:my-8`}>
                    <div className="relative z-10 space-y-3">
                      <span className="w-11 h-11 rounded-xl bg-white/[0.07] border border-white/[0.12] flex items-center justify-center mx-auto text-zinc-200">
                        <Sparkles className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                        No Active Internships Listed Right Now
                      </h2>
                      <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                        Curated research and company internship opportunities will appear here as soon as they are published by the administrator.
                      </p>
                    </div>
                  </div>
                ) : filteredAndSorted.length === 0 ? (
                  <div className={`${THEME_CLASSES.instituteSubtleCard} p-6 sm:p-10 text-center max-w-xl mx-auto my-6 sm:my-8`}>
                    <div className="relative z-10 space-y-3">
                      <p className="font-display text-lg sm:text-xl font-bold text-white">
                        No internships matched your filters
                      </p>
                      <p className="text-xs text-zinc-400">
                        Try clearing your search terms or broadening the domain, stipend, or eligibility filters.
                      </p>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className={`${THEME_CLASSES.instituteMutedSilverButton} px-5 py-2 text-xs font-semibold cursor-pointer`}
                      >
                        Reset All Filters
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 sm:space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] text-zinc-400">
                        Showing <strong className="text-white tabular-nums">{filteredAndSorted.length}</strong>{' '}
                        {filteredAndSorted.length === 1 ? 'opportunity' : 'opportunities'}
                      </p>
                      {(activeFilterCount > 0 || searchQuery) && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="lg:hidden inline-flex items-center gap-1 font-mono text-[11px] text-indigo-300 hover:text-indigo-200 cursor-pointer"
                        >
                          <X className="w-3 h-3" aria-hidden="true" />
                          <span>Clear filters</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                      {filteredAndSorted.map((item, idx) => (
                        <InternshipCard
                          key={item.id}
                          internship={item}
                          organization={orgMap[item.organizationId]}
                          highlightAlt={idx % 2 === 1}
                          onOpenDetail={() => setSelectedInternship(item)}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {selectedInternship && (
        <InternshipDetailModal
          internship={selectedInternship}
          organization={orgMap[selectedInternship.organizationId]}
          onClose={() => setSelectedInternship(null)}
        />
      )}
    </div>
  );
}
