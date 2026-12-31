import { useEffect, useMemo, useRef, useState } from 'react';
import { useFirebase } from './FirebaseProvider';
import {
  loadWorkspacePreferences,
  sanitizeWorkspacePrefs,
  saveWorkspacePreferences,
} from '../services/userSync';
import { trackEvent } from '../services/analytics';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bookmark,
  Briefcase,
  Calculator,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Compass,
  Flag,
  Layers,
  Mail,
  Search,
  Square,
  Wrench,
  X,
} from 'lucide-react';
import { CHANNEL } from '../data/channelData';
import {
  COLLEGE_SPACE_CONTACT_EMAIL,
  COLLEGE_SPACE_FILTERS,
  COMMON_RESOURCES,
  CollegeResource,
  DEGREE_PROGRAMS,
  DegreeProgram,
  GENERAL_CAREER_RESOURCES,
  ResourcePricing,
  ResourceTagColor,
  ResourceType,
  RoadmapStage,
  TopHirer,
  getAllSearchableResources,
} from '../data/collegeSpaceData';
import {
  BRAND_INFO,
  INSTITUTES,
  type InstituteRecord,
  type PageId,
} from '../data/iatxPortalData';
import { THEME_CLASSES } from '../theme/cardTheme';
import { CgpaCalculator } from './CgpaCalculator';
import { IatxLogo } from './Logo';
import { DeciderRankPredictorButtons } from './DeciderRankPredictorButtons';
import {
  COLLEGE_SPACE_CONFIG_UPDATED_EVENT,
  DEFAULT_COLLEGE_SPACE_CONFIG,
  getCollegeSpaceCutoutOption,
  loadCollegeSpaceConfig,
  resolveCollegeSpaceCutoutUrl,
  resolveDegreeCardTheme,
  type CollegeSpaceDegreeCardThemeId,
  type CollegeSpaceSiteConfig,
} from '../services/collegeSpaceConfig';

interface CollegeSpacePageProps {
  onNavigatePage: (page: PageId) => void;
}

type LandingView = 'degrees' | 'common' | 'saved';

const STORAGE_KEY_SAVED = 'collegeSpace_saved_v1';
const STORAGE_KEY_SKILLS = 'collegeSpace_skills_v1';

function readDegreeFromHash(): string | null {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (!hash.startsWith('college-space/')) return null;
  const slug = hash.slice('college-space/'.length);
  return DEGREE_PROGRAMS.some((d) => d.id === slug) ? slug : null;
}

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

const STUDIO_PURPLE_DEGREE_IDS = new Set(['data-science-ai-ml', 'optometry', 'btech-cse']);

const FEATURED_STUDIO_RESOURCE_IDS = new Set([
  // Data Science & AI-ML
  'ds-kaggle',
  'ds-huggingface',
  'ds-road-3',
  'ds-tool-colab',
  'ds-tool-pytorch',
  // IISER Physics
  'phy-mit-ocw',
  'phy-phet',
  'phy-road-3',
  'phy-tool-scipy',
  'phy-tool-overleaf',
  // IISER Chemistry
  'chem-pubchem',
  'chem-nptel',
  'chem-road-2',
  'chem-tool-chemdraw',
  'chem-tool-avogadro',
  // IISER Biology
  'ibio-ncbi',
  'ibio-uniprot',
  'ibio-road-3',
  'ibio-tool-imagej',
  'ibio-tool-rstudio',
  // Earth Science
  'earth-nasa-data',
  'earth-usgs',
  'earth-road-3',
  'earth-tool-qgis',
  'earth-tool-gee',
  // BTech CSE
  'cse-leetcode',
  'cse-codeforces',
  'cse-road-1',
  'cse-tool-vscode',
  'cse-tool-docker',
  // BTech Civil
  'civil-nptel',
  'civil-autodesk-learn',
  'civil-road-2',
  'civil-tool-autocad',
  'civil-tool-revit',
  // BTech Biotech
  'bio-ncbi',
  'bio-benchling',
  'bio-road-3',
  'bio-tool-benchling',
  'bio-tool-rstudio',
  // Optometry
  'opt-eyewiki',
  'opt-review',
  'opt-road-1',
  'opt-tool-eyewiki',
  'opt-tool-aoa',
  // Common & Careers
  'common-nptel',
  'common-overleaf',
  'common-zotero',
  'common-internshala',
  'career-linkedin-jobs',
  'career-wellfound',
]);

const TAG_COLOR_TEXT_MAP: Record<ResourceTagColor, string> = {
  blue: 'text-blue-300',
  violet: 'text-violet-300',
  pink: 'text-pink-300',
  coral: 'text-orange-300',
  slate: 'text-zinc-300',
};

function buildBrokenLinkMailto(context: string): string {
  const subject = encodeURIComponent(`College Space Broken Link — ${context}`);
  const body = encodeURIComponent(
    `Hi Ananda,\n\nI found a broken or outdated link in College Space (${context}):\n\nResource name:\nURL:\nIssue:\n`
  );
  return `mailto:${COLLEGE_SPACE_CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function getHirerInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

function TopHirerCircle({ hirer, zIndex }: { hirer: TopHirer; zIndex: number }) {
  const [failed, setFailed] = useState(false);

  return (
    <a
      href={hirer.careersUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={hirer.name}
      aria-label={`Open ${hirer.name} careers page`}
      style={{ zIndex }}
      className="relative inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white ring-2 ring-[#09090b] overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 hover:-translate-y-0.5 hover:!z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white focus-visible:!z-30"
    >
      {!failed ? (
        <img
          src={`https://logos.hunter.io/${hirer.domain}`}
          alt={hirer.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-5 h-5 sm:w-7 sm:h-7 object-contain"
        />
      ) : (
        <span className="text-[10px] sm:text-[11px] font-bold text-[#09090b] tracking-tight select-none">
          {getHirerInitials(hirer.name)}
        </span>
      )}
    </a>
  );
}

function TopHirersWidget({ hirers }: { hirers: TopHirer[] }) {
  return (
    <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
      <span className="font-mono text-[10.5px] sm:text-[11px] text-zinc-400">Top Hirers</span>
      <div className="flex items-center -space-x-2 sm:-space-x-2.5 max-w-full overflow-x-auto no-scrollbar py-0.5">
        {hirers.map((hirer, idx) => (
          <TopHirerCircle
            key={`${hirer.domain}-${hirer.name}`}
            hirer={hirer}
            zIndex={hirers.length - idx}
          />
        ))}
      </div>
    </div>
  );
}

function DegreeHirerAvatar({ hirer, zIndex }: { hirer: TopHirer; zIndex: number }) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      style={{ zIndex }}
      title={hirer.name}
      aria-label={hirer.name}
      className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-white ring-2 ring-[#030304] overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 hover:!z-30 p-0.5 shadow-sm"
    >
      {!failed ? (
        <img
          src={`https://logos.hunter.io/${hirer.domain}`}
          alt={hirer.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain"
        />
      ) : (
        <span className="text-[8px] font-bold text-[#09090b] tracking-tight select-none">
          {getHirerInitials(hirer.name)}
        </span>
      )}
    </span>
  );
}

const IISER_INSTITUTES: InstituteRecord[] = INSTITUTES.filter(
  (inst) => inst.category === 'iiser'
);

function IiserCircleAvatar({ institute, zIndex }: { institute: InstituteRecord; zIndex: number }) {
  const [srcIdx, setSrcIdx] = useState(0);
  const domain = getHostname(institute.officialUrl);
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
      className="relative inline-flex items-center justify-center w-14 h-14 sm:w-[68px] sm:h-[68px] rounded-full bg-white ring-[2.5px] sm:ring-[3px] ring-[#07091b] overflow-hidden shrink-0 transition-transform duration-200 hover:scale-110 hover:!z-30 p-1.5 sm:p-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white focus-visible:!z-30"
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
        <span className="text-[11px] sm:text-xs font-bold text-[#09090b] tracking-tight select-none">
          {institute.monogram}
        </span>
      )}
    </a>
  );
}

interface DegreeProgramCardProps {
  degree: DegreeProgram;
  cardTheme: CollegeSpaceDegreeCardThemeId;
  onOpen: (id: string) => void;
}

function DegreeProgramCard({ degree, cardTheme, onOpen }: DegreeProgramCardProps) {
  const isStudio = cardTheme === 'purple-halftone';
  const isShimmer = cardTheme === 'obsidian-blue-shimmer';
  const visibleHirers = degree.topHirers.slice(0, 5);
  const remainingHirers = Math.max(0, degree.topHirers.length - 5);
  const totalCuratedCount =
    degree.coreResources.length + degree.roadmap.length + degree.tools.length;

  const cardBody = (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(degree.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(degree.id);
        }
      }}
      style={
        isShimmer
          ? {
              background:
                'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
              borderRadius: '12px',
            }
          : undefined
      }
      className={`group text-left flex flex-col justify-between p-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 font-sans h-full ${
        isShimmer
          ? 'relative z-10 overflow-hidden transition-all duration-200 hover:brightness-[1.07]'
          : isStudio
            ? 'cs-card-studio cs-card-studio-interactive'
            : 'cs-card-obsidian cs-card-obsidian-interactive'
      }`}
    >
      {isShimmer && (
        <span aria-hidden="true" className="bento-decider-sheen z-0" />
      )}
      <div className="relative z-10 flex flex-col flex-1 justify-between">
        <div>
          {/* Prominent Enlarged Degree Name (1.5x-1.6x scale) + Compact Meta */}
          <div className="space-y-1">
            <h3 className="font-sans text-[27px] sm:text-[30px] font-extrabold text-white leading-[1.07] tracking-[-0.035em]">
              {degree.name}
            </h3>
            <p className={`text-[11px] ${isStudio ? 'text-indigo-100/80' : 'text-zinc-400'}`}>
              {degree.group} · Program {degree.code}
            </p>
          </div>

          {/* Compact Resource Stat & Reduced Tagline */}
          <div className="mt-2.5 space-y-1">
            <div className="flex items-baseline gap-1.5">
              <span className="font-sans text-[21px] font-bold text-white leading-none tracking-[-0.03em] tabular-nums">
                {totalCuratedCount}
              </span>
              <span
                className={`text-[11px] font-medium ${
                  isStudio ? 'text-indigo-200/75' : 'text-zinc-400'
                }`}
              >
                /curated resources
              </span>
            </div>
            <p
              className={`text-[11px] leading-snug line-clamp-2 ${
                isStudio ? 'text-indigo-100/70' : 'text-zinc-400'
              }`}
            >
              {degree.tagline}
            </p>
          </div>

          {/* Compact Metallic Silver-White Action Button */}
          <div className="mt-3.5">
            <div className="cs-btn-silver w-full min-h-[34px] px-3 py-1.5 text-[11.5px] font-semibold tracking-tight flex items-center justify-center gap-1">
              <span>Open Degree Workspace</span>
              <ChevronRight
                className="w-3.5 h-3.5 text-[#09090b] group-hover:translate-x-0.5 transition-transform shrink-0"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Compact Lower Feature Checklist */}
          <ul className="mt-3.5 space-y-1.5 text-[11px]">
            <li className="flex items-center gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                  isStudio
                    ? 'bg-indigo-500/25 text-indigo-300'
                    : 'bg-white/[0.11] text-zinc-200'
                }`}
              >
                <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className={isStudio ? 'text-indigo-200/90 font-medium' : 'text-zinc-200'}>
                {degree.coreResources.length} core practice &amp; skill platforms
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                  isStudio
                    ? 'bg-indigo-500/25 text-indigo-300'
                    : 'bg-white/[0.11] text-zinc-200'
                }`}
              >
                <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className="text-zinc-300">
                {degree.roadmap.length}-stage structured learning roadmap
              </span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full bg-white/[0.08] text-zinc-400 flex items-center justify-center shrink-0">
                <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className="text-zinc-400">
                {degree.tools.length} coursework &amp; lab tools + careers
              </span>
            </li>
          </ul>
        </div>

        {/* Preserved Stacked Overlapping Hirer Logos */}
        <div className="mt-3.5 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2.5">
          <div className="flex items-center -space-x-1.5 py-0.5">
            {visibleHirers.map((hirer, idx) => (
              <DegreeHirerAvatar
                key={`${hirer.domain}-${hirer.name}`}
                hirer={hirer}
                zIndex={visibleHirers.length - idx}
              />
            ))}
            {remainingHirers > 0 && (
              <span
                style={{ zIndex: 0 }}
                className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#18181f] text-[9px] font-mono font-semibold text-zinc-200 ring-2 ring-[#030304] shrink-0"
              >
                +{remainingHirers}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium text-zinc-400 shrink-0">
            Top Hirers
          </span>
        </div>
      </div>
    </div>
  );

  if (isShimmer) {
    return (
      <div className="bento-decider-shell h-full" style={{ borderRadius: '13px' }}>
        {cardBody}
      </div>
    );
  }

  return cardBody;
}

interface ResourceCardProps {
  resource: CollegeResource;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  stageHeader?: string;
  contextLabel?: string;
}

const PREFER_FAVICON_HOSTS = new Set([
  'colab.research.google.com',
  'scholar.google.com',
  'earthengine.google.com',
  'developers.google.com',
  'code.visualstudio.com',
  'docs.github.com',
  'public.tableau.com',
  'apps.ankiweb.net',
  'nptel.ac.in',
  'swayam.gov.in',
  'aicte-india.org',
  'ocw.mit.edu',
  'arxiv.org',
  'phet.colorado.edu',
  'ncbi.nlm.nih.gov',
  'blast.ncbi.nlm.nih.gov',
  'pubmed.ncbi.nlm.nih.gov',
  'pubchem.ncbi.nlm.nih.gov',
  'earthobservatory.nasa.gov',
  'earthdata.nasa.gov',
  'appliedsciences.nasa.gov',
  'earthquake.usgs.gov',
  'pubs.usgs.gov',
  'usgs.gov',
  'iris.edu',
  '3blue1brown.com',
]);

function getRootDomain(hostname: string): string {
  const parts = hostname.split('.').filter(Boolean);
  if (parts.length <= 2) return hostname;
  const lastTwo = parts.slice(-2).join('.');
  const multiPartTlds = new Set(['ac.in', 'gov.in', 'co.in', 'res.in', 'co.uk', 'org.uk', 'ac.uk']);
  if (multiPartTlds.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

function getLogoCandidates(url: string): string[] {
  const host = getHostname(url);
  if (!host || host === url) return [];
  const rootDomain = getRootDomain(host);
  const hunterUrl = `https://logos.hunter.io/${rootDomain}`;
  const faviconHostUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
  const faviconRootUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(rootDomain)}&sz=128`;

  const candidates = PREFER_FAVICON_HOSTS.has(host)
    ? [faviconHostUrl, hunterUrl, faviconRootUrl]
    : [hunterUrl, faviconHostUrl, faviconRootUrl];

  return Array.from(new Set(candidates));
}

function ResourceLogo({ url, name }: { url: string; name: string }) {
  const candidates = useMemo(() => getLogoCandidates(url), [url]);
  const [candidateIdx, setCandidateIdx] = useState(0);

  if (candidates.length === 0 || candidateIdx >= candidates.length) {
    return null;
  }

  return (
    <span className="w-8 h-8 rounded-md bg-white p-1 border border-white/15 shrink-0 flex items-center justify-center overflow-hidden shadow-sm">
      <img
        src={candidates[candidateIdx]}
        alt={`${name} logo`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setCandidateIdx((prev) => prev + 1)}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth === 0 || img.naturalHeight === 0) {
            setCandidateIdx((prev) => prev + 1);
          }
        }}
        className="w-full h-full object-contain"
      />
    </span>
  );
}

function ResourceCard({
  resource,
  isSaved,
  onToggleSave,
  stageHeader,
  contextLabel,
}: ResourceCardProps) {
  const isSpecialStudio = FEATURED_STUDIO_RESOURCE_IDS.has(resource.id);

  return (
    <article
      className={`group flex flex-col justify-between p-3.5 sm:p-4 font-sans ${
        isSpecialStudio
          ? 'cs-card-studio-sm cs-card-studio-interactive'
          : 'cs-card-obsidian-sm cs-card-obsidian-interactive'
      }`}
    >
      <div className="relative z-10 flex flex-col justify-between flex-1 gap-3">
        <div className="space-y-2.5">
          {/* Context / Stage Kicker if present */}
          {(stageHeader || contextLabel) && (
            <p
              className={`font-mono text-[10px] truncate ${
                isSpecialStudio ? 'text-indigo-200/80' : 'text-zinc-400'
              }`}
            >
              {stageHeader ?? contextLabel}
            </p>
          )}

          {/* Header Row: Logo + Title + Unboxed Metadata + Bookmark Toggle */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <ResourceLogo url={resource.url} name={resource.name} />
              <div className="min-w-0">
                <h3 className="font-sans text-[14.5px] font-bold text-white leading-snug tracking-[-0.02em] truncate">
                  {resource.name}
                </h3>
                <p className="text-[10.5px] text-zinc-400 truncate mt-0.5">
                  <span
                    className={
                      isSpecialStudio
                        ? 'text-indigo-200 font-medium'
                        : TAG_COLOR_TEXT_MAP[resource.tagColor]
                    }
                  >
                    {resource.categoryLabel}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="text-zinc-300">{resource.pricing}</span>
                  {resource.indiaSpecific && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>India</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onToggleSave(resource.id)}
              aria-pressed={isSaved}
              aria-label={isSaved ? `Remove ${resource.name} from Saved List` : `Save ${resource.name} to My List`}
              title={isSaved ? 'Saved to My List' : 'Save to My List'}
              className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-white text-[#09090b] border-white'
                  : 'bg-white/[0.06] text-zinc-300 border-white/[0.14] hover:text-white hover:border-white/[0.3]'
              }`}
            >
              <Bookmark
                className="w-3 h-3"
                fill={isSaved ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>
          </div>

          <p className="text-[11.5px] text-zinc-400 leading-snug line-clamp-3">
            {resource.description}
          </p>
        </div>

        <div className="space-y-3">
          {/* Compact Metallic Silver-White Open CTA */}
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="cs-btn-silver w-full min-h-[34px] px-3 py-1.5 font-semibold text-[11.5px] tracking-tight inline-flex items-center justify-center gap-1"
          >
            <span>Open Resource</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </a>

          {/* Pure-black compact lower check rows */}
          <ul className="space-y-1.5 text-[10.5px]">
            <li className="flex items-center gap-2 min-w-0">
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                  isSpecialStudio
                    ? 'bg-indigo-500/25 text-indigo-300'
                    : 'bg-white/[0.1] text-zinc-200'
                }`}
              >
                <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className="truncate text-zinc-300 font-medium">{getHostname(resource.url)}</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 rounded-full bg-white/[0.07] text-zinc-400 flex items-center justify-center shrink-0">
                <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <span className="text-zinc-400 truncate">
                {resource.type} · {resource.pricing} access
              </span>
            </li>
          </ul>
        </div>
      </div>
    </article>
  );
}

function CollegeSpaceHeroArtwork({ degreeCount, totalCount }: { degreeCount: number; totalCount: number }) {
  return (
    <div
      className="price-art-card w-full aspect-[2/1] sm:aspect-[16/10] select-none"
      aria-label={`College Space hub (CSP): ${degreeCount} degrees and ${totalCount} curated links`}
    >
      {/* Monumental bold CSP artwork sitting behind the glowing aurora wave */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 text-center"
        aria-hidden="true"
      >
        <span className="font-display font-black tracking-[-0.06em] text-[#fafafa] leading-none text-[clamp(5.5rem,23vw,9rem)] sm:text-[clamp(6.8rem,13vw,10.8rem)] -translate-y-1 sm:-translate-y-2">
          CSP
        </span>
      </div>

      <svg
        viewBox="0 0 400 250"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="csBlue" cx="32%" cy="64%" r="50%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#6366f1" stopOpacity="0.54" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="csPink" cx="64%" cy="78%" r="52%">
            <stop offset="0%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="55%" stopColor="#f43f5e" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="csCoral" cx="84%" cy="94%" r="44%">
            <stop offset="0%" stopColor="#fb923c" stopOpacity="0.96" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="csWave" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.88" />
            <stop offset="38%" stopColor="#7c3aed" stopOpacity="0.88" />
            <stop offset="72%" stopColor="#ec4899" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0.96" />
          </linearGradient>
          <filter id="csGrainHero" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.85"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncA type="linear" slope="0.09" />
            </feComponentTransfer>
          </filter>
        </defs>

        <path
          d="M-20 152 C 48 110, 102 118, 156 150 C 210 180, 266 122, 330 140 C 368 150, 394 132, 420 118 L420 265 L-20 265 Z"
          fill="url(#csWave)"
          opacity="0.72"
          style={{ filter: 'blur(18px)' }}
        />
        <rect x="0" y="78" width="400" height="172" fill="url(#csBlue)" style={{ mixBlendMode: 'screen' }} />
        <rect x="0" y="96" width="400" height="154" fill="url(#csPink)" />
        <rect x="0" y="122" width="400" height="128" fill="url(#csCoral)" />
        <path
          d="M-10 200 C 54 156, 114 220, 180 186 C 244 154, 296 208, 358 168 C 380 152, 398 158, 412 150 L412 260 L-10 260 Z"
          fill="url(#csWave)"
          opacity="0.9"
          style={{ filter: 'blur(6px)' }}
        />
        <rect width="400" height="250" filter="url(#csGrainHero)" />
      </svg>

      <div className="absolute inset-x-0 bottom-0 px-5 py-4 flex items-end justify-between text-white/95">
        <span className="font-display text-sm font-bold tracking-tight drop-shadow">
          College Space
        </span>
        <span className="font-mono text-[11px] font-medium text-white/90 drop-shadow tabular-nums">
          {degreeCount} Degrees · {totalCount} links
        </span>
      </div>
    </div>
  );
}

interface SectionHeaderProps {
  id?: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  reportContext: string;
  countLabel?: string;
}

function SectionHeader({
  id,
  icon,
  title,
  description,
  reportContext,
  countLabel,
}: SectionHeaderProps) {
  return (
    <div
      id={id}
      className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-white/[0.08] scroll-mt-24"
    >
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-lg bg-white/[0.05] border border-white/[0.12] flex items-center justify-center shrink-0 text-zinc-200 mt-0.5">
          {icon}
        </span>
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
              {title}
            </h3>
            {countLabel && (
              <span className="font-mono text-xs text-zinc-500">{countLabel}</span>
            )}
          </div>
          <p className="text-sm text-zinc-400 mt-0.5 leading-relaxed">{description}</p>
        </div>
      </div>

      <a
        href={buildBrokenLinkMailto(reportContext)}
        className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors shrink-0 self-start sm:self-end"
      >
        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Report a broken link</span>
      </a>
    </div>
  );
}

interface FilterToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder: string;
  selectedPricing: ResourcePricing[];
  selectedTypes: ResourceType[];
  onTogglePricing: (p: ResourcePricing) => void;
  onToggleType: (t: ResourceType) => void;
  onClearAll: () => void;
}

function FilterToolbar({
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  selectedPricing,
  selectedTypes,
  onTogglePricing,
  onToggleType,
  onClearAll,
}: FilterToolbarProps) {
  const hasFilters =
    searchQuery.trim().length > 0 || selectedPricing.length > 0 || selectedTypes.length > 0;
  const activeChipCount = selectedPricing.length + selectedTypes.length;
  const [mobileChipsOpen, setMobileChipsOpen] = useState(false);

  return (
    <div className="cs-card-obsidian-sm p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
      <div className="relative z-10 flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-lg bg-[#09090b] border border-white/[0.12] text-xs sm:text-[15px] text-white placeholder-zinc-500 focus:outline-none focus:border-blue-400/70 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="w-7 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileChipsOpen((prev) => !prev)}
          aria-expanded={mobileChipsOpen}
          className={`sm:hidden shrink-0 px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
            mobileChipsOpen || activeChipCount > 0
              ? 'bg-white text-[#09090b] border-white font-semibold'
              : 'bg-white/[0.04] text-zinc-300 border-white/[0.12]'
          }`}
        >
          Filters{activeChipCount > 0 ? ` (${activeChipCount})` : ''}
        </button>
      </div>

      <div
        className={`relative z-10 ${
          mobileChipsOpen || activeChipCount > 0 ? 'flex' : 'hidden sm:flex'
        } flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 pt-1`}
      >
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          <span className="font-mono text-[11px] text-zinc-500 mr-1 shrink-0">Pricing:</span>
          {COLLEGE_SPACE_FILTERS.pricing.map((p) => {
            const active = selectedPricing.includes(p);
            return (
              <button
                key={p}
                type="button"
                aria-pressed={active}
                onClick={() => onTogglePricing(p)}
                className={`whitespace-nowrap shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#09090b] border-white font-semibold'
                    : 'bg-white/[0.03] text-zinc-300 border-white/[0.12] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {p}
              </button>
            );
          })}

          <span className="font-mono text-[11px] text-zinc-500 ml-2 sm:ml-3 mr-1 shrink-0">Type:</span>
          {COLLEGE_SPACE_FILTERS.types.map((t) => {
            const active = selectedTypes.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleType(t)}
                className={`whitespace-nowrap shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#09090b] border-white font-semibold'
                    : 'bg-white/[0.03] text-zinc-300 border-white/[0.12] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-mono text-zinc-300 hover:text-white underline underline-offset-4 cursor-pointer self-start lg:self-auto shrink-0"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

function EmptyResourceState({
  label,
  onClear,
  reportContext,
}: {
  label: string;
  onClear?: () => void;
  reportContext: string;
}) {
  return (
    <div className="cs-card-obsidian-sm p-6 text-center">
      <div className="relative z-10 space-y-2.5">
        <p className="font-display text-base font-semibold text-white">
          No matching resources in {label}
        </p>
        <p className="text-sm text-zinc-400 max-w-md mx-auto">
          Try clearing a filter chip or broadening your search term.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="cs-btn-silver px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Clear filters
            </button>
          )}
          <a
            href={buildBrokenLinkMailto(reportContext)}
            className="px-4 py-2 rounded-lg bg-white/[0.06] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.1] transition-colors"
          >
            Suggest or report a link
          </a>
        </div>
      </div>
    </div>
  );
}

function matchesResource(
  res: CollegeResource,
  query: string,
  pricing: ResourcePricing[],
  types: ResourceType[]
): boolean {
  if (pricing.length > 0 && !pricing.includes(res.pricing)) return false;
  if (types.length > 0 && !types.includes(res.type)) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    res.name,
    res.description,
    res.categoryLabel,
    res.type,
    res.pricing,
    ...(res.tags ?? []),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}

export function CollegeSpacePage({ onNavigatePage }: CollegeSpacePageProps) {
  const [selectedDegreeId, setSelectedDegreeId] = useState<string | null>(() => readDegreeFromHash());
  const [landingView, setLandingView] = useState<LandingView>('degrees');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPricing, setSelectedPricing] = useState<ResourcePricing[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<ResourceType[]>([]);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toolkitOpen, setToolkitOpen] = useState(false);
  const [contactImgError, setContactImgError] = useState(false);
  const [cutoutImgError, setCutoutImgError] = useState(false);
  const [collegeSpaceConfig, setCollegeSpaceConfig] = useState<CollegeSpaceSiteConfig>(
    DEFAULT_COLLEGE_SPACE_CONFIG
  );
  const [checkedSkills, setCheckedSkills] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_SKILLS);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_SAVED);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const { user, authReady, profileReady } = useFirebase();
  const uid = user?.uid ?? null;
  const prefsDocExistsRef = useRef(false);
  const prefsLoadedUidRef = useRef<string | null>(null);
  const lastSyncedJsonRef = useRef<string>('');
  const syncTimerRef = useRef<number | null>(null);
  const savedIdsRef = useRef<string[]>(savedIds);
  const checkedSkillsRef = useRef<Record<string, boolean>>(checkedSkills);
  savedIdsRef.current = savedIds;
  checkedSkillsRef.current = checkedSkills;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SKILLS, JSON.stringify(checkedSkills));
    } catch {
      // Ignore storage quota or private browsing errors
    }
  }, [checkedSkills]);

  useEffect(() => {
    if (!authReady || !uid || !profileReady) {
      if (!uid) {
        prefsLoadedUidRef.current = null;
        prefsDocExistsRef.current = false;
        lastSyncedJsonRef.current = '';
      }
      return;
    }
    if (prefsLoadedUidRef.current === uid) return;

    let cancelled = false;
    (async () => {
      try {
        const remote = await loadWorkspacePreferences(uid);
        if (cancelled) return;
        prefsLoadedUidRef.current = uid;
        if (remote) {
          prefsDocExistsRef.current = true;
          const localChecked = Object.keys(checkedSkillsRef.current).filter(
            (k) => checkedSkillsRef.current[k]
          );
          const mergedSaved = Array.from(
            new Set([...remote.savedResourceIds, ...savedIdsRef.current])
          );
          const mergedChecked = Array.from(
            new Set([...remote.checkedSkillIds, ...localChecked])
          );
          const sanitized = sanitizeWorkspacePrefs({
            savedResourceIds: mergedSaved,
            checkedSkillIds: mergedChecked,
          });
          lastSyncedJsonRef.current = JSON.stringify({
            savedResourceIds: remote.savedResourceIds,
            checkedSkillIds: remote.checkedSkillIds,
          });
          setSavedIds(sanitized.savedResourceIds);
          setCheckedSkills(
            sanitized.checkedSkillIds.reduce<Record<string, boolean>>((acc, id) => {
              acc[id] = true;
              return acc;
            }, {})
          );
        } else {
          prefsDocExistsRef.current = false;
          lastSyncedJsonRef.current = '';
        }
      } catch (err) {
        console.error('Failed to load College Space preferences:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, uid, profileReady]);

  useEffect(() => {
    if (!authReady || !uid || !profileReady || prefsLoadedUidRef.current !== uid) {
      return;
    }
    const checkedSkillIds = Object.keys(checkedSkills).filter((k) => checkedSkills[k]);
    const sanitized = sanitizeWorkspacePrefs({
      savedResourceIds: savedIds,
      checkedSkillIds,
    });
    const nextJson = JSON.stringify(sanitized);
    if (nextJson === lastSyncedJsonRef.current) return;
    if (!prefsDocExistsRef.current && sanitized.savedResourceIds.length === 0 && sanitized.checkedSkillIds.length === 0) {
      return;
    }

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(async () => {
      try {
        await saveWorkspacePreferences(uid, sanitized, prefsDocExistsRef.current);
        prefsDocExistsRef.current = true;
        lastSyncedJsonRef.current = nextJson;
      } catch (err) {
        console.error('Failed to sync College Space preferences:', err);
      }
    }, 1200);

    return () => {
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [authReady, uid, profileReady, savedIds, checkedSkills]);

  useEffect(() => {
    const onHashChange = () => {
      setSelectedDegreeId(readDegreeFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (selectedDegreeId) {
      void trackEvent('degree_view', { degree_id: selectedDegreeId });
    }
  }, [selectedDegreeId]);

  useEffect(() => {
    let cancelled = false;
    void loadCollegeSpaceConfig()
      .then((cfg) => {
        if (!cancelled) {
          setCollegeSpaceConfig(cfg);
          setCutoutImgError(false);
        }
      })
      .catch(() => {
        // Keep default College Space config cleanly if read fails
      });

    const onConfigUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CollegeSpaceSiteConfig>).detail;
      if (!cancelled && detail) {
        setCollegeSpaceConfig(detail);
        setCutoutImgError(false);
      }
    };
    window.addEventListener(COLLEGE_SPACE_CONFIG_UPDATED_EVENT, onConfigUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(COLLEGE_SPACE_CONFIG_UPDATED_EVENT, onConfigUpdated);
    };
  }, []);

  const allSearchable = useMemo(() => getAllSearchableResources(), []);

  const uniqueResourceCount = useMemo(() => {
    const seen = new Set<string>();
    for (const item of allSearchable) {
      seen.add(item.resource.url);
    }
    return seen.size;
  }, [allSearchable]);

  const selectedDegree: DegreeProgram | null = useMemo(
    () => DEGREE_PROGRAMS.find((d) => d.id === selectedDegreeId) ?? null,
    [selectedDegreeId]
  );

  const toggleSave = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const togglePricing = (p: ResourcePricing) => {
    setSelectedPricing((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const toggleType = (t: ResourceType) => {
    setSelectedTypes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedPricing([]);
    setSelectedTypes([]);
  };

  const handleCloseSearch = () => {
    clearFilters();
    setIsSearchOpen(false);
  };

  const handleOpenDegree = (id: string) => {
    clearFilters();
    setIsSearchOpen(false);
    setSelectedDegreeId(id);
    const nextHash = `#college-space/${id}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToLanding = () => {
    clearFilters();
    setIsSearchOpen(false);
    setSelectedDegreeId(null);
    if (window.location.hash !== '#college-space') {
      window.history.pushState(null, '', '#college-space');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isGlobalFiltering =
    !selectedDegree &&
    (searchQuery.trim().length > 0 || selectedPricing.length > 0 || selectedTypes.length > 0);

  const globalResults = useMemo(() => {
    if (!isGlobalFiltering) return [];
    const seen = new Set<string>();
    return allSearchable.filter((item) => {
      if (!matchesResource(item.resource, searchQuery, selectedPricing, selectedTypes)) {
        return false;
      }
      const key = `${item.resource.id}-${item.sourceLabel}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [allSearchable, isGlobalFiltering, searchQuery, selectedPricing, selectedTypes]);

  const savedEntries = useMemo(() => {
    const idSet = new Set(savedIds);
    const seen = new Set<string>();
    return allSearchable.filter((item) => {
      if (!idSet.has(item.resource.id)) return false;
      if (seen.has(item.resource.id)) return false;
      seen.add(item.resource.id);
      return matchesResource(item.resource, searchQuery, selectedPricing, selectedTypes);
    });
  }, [allSearchable, savedIds, searchQuery, selectedPricing, selectedTypes]);

  const filteredCommon = useMemo(
    () =>
      COMMON_RESOURCES.filter((res) =>
        matchesResource(res, searchQuery, selectedPricing, selectedTypes)
      ),
    [searchQuery, selectedPricing, selectedTypes]
  );

  // Selected degree filtered lists
  const degreeCore = useMemo(
    () =>
      selectedDegree
        ? selectedDegree.coreResources.filter((r) =>
            matchesResource(r, searchQuery, selectedPricing, selectedTypes)
          )
        : [],
    [selectedDegree, searchQuery, selectedPricing, selectedTypes]
  );

  const degreeRoadmap: RoadmapStage[] = useMemo(
    () =>
      selectedDegree
        ? selectedDegree.roadmap.filter((r) =>
            matchesResource(r, searchQuery, selectedPricing, selectedTypes)
          )
        : [],
    [selectedDegree, searchQuery, selectedPricing, selectedTypes]
  );

  const degreeTools = useMemo(
    () =>
      selectedDegree
        ? selectedDegree.tools.filter((r) =>
            matchesResource(r, searchQuery, selectedPricing, selectedTypes)
          )
        : [],
    [selectedDegree, searchQuery, selectedPricing, selectedTypes]
  );

  const degreeCareers = useMemo(
    () =>
      GENERAL_CAREER_RESOURCES.filter((r) =>
        matchesResource(r, searchQuery, selectedPricing, selectedTypes)
      ),
    [searchQuery, selectedPricing, selectedTypes]
  );

  const toggleSkillCheck = (degreeId: string, skill: string) => {
    const key = `${degreeId}:${skill}`;
    setCheckedSkills((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className={`${THEME_CLASSES.heroSectionBg} text-[#FAFAFA] min-h-screen`}>
      {/* DEGREE DETAIL VIEW */}
      {selectedDegree ? (
        <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-11 space-y-10 sm:space-y-12">
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleBackToLanding}
                    className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>All Degrees</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDegreeId(null);
                      setLandingView('saved');
                      clearFilters();
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-zinc-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Saved ({savedIds.length})</span>
                  </button>
                </div>

                <TopHirersWidget hirers={selectedDegree.topHirers} />
              </div>

              {(() => {
                const activeTheme = resolveDegreeCardTheme(
                  selectedDegree.id,
                  collegeSpaceConfig.degreeCardThemes
                );
                const isPurpleHero =
                  activeTheme === 'purple-halftone' ||
                  (!collegeSpaceConfig.degreeCardThemes[selectedDegree.id as keyof typeof collegeSpaceConfig.degreeCardThemes] &&
                    STUDIO_PURPLE_DEGREE_IDS.has(selectedDegree.id));
                const isShimmerHero = activeTheme === 'obsidian-blue-shimmer';
                const heroInner = (
                  <div
                    style={
                      isShimmerHero
                        ? {
                            background:
                              'linear-gradient(155deg, #16171b 0%, #101115 58%, #18191e 100%)',
                            borderRadius: '12px',
                          }
                        : undefined
                    }
                    className={`p-6 sm:p-9 lg:p-10 ${
                      isShimmerHero
                        ? 'relative z-10 overflow-hidden'
                        : isPurpleHero
                          ? 'cs-card-studio'
                          : 'cs-card-obsidian'
                    }`}
                  >
                    {isShimmerHero && (
                      <span aria-hidden="true" className="bento-decider-sheen z-0" />
                    )}
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                      <div className="space-y-3 max-w-2xl">
                        <p
                          className={`font-mono text-xs ${
                            isPurpleHero ? 'text-indigo-200/85' : 'text-zinc-300/90'
                          }`}
                        >
                          Program {selectedDegree.code} · {selectedDegree.group}
                        </p>
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-black tracking-[-0.035em] text-white leading-[1.04]">
                      {selectedDegree.name}
                    </h1>
                    <p className="text-[15px] sm:text-[16px] text-zinc-300 leading-relaxed">
                      {selectedDegree.tagline}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 text-xs font-mono w-full sm:w-auto">
                    {(
                      [
                        { targetId: 'cs-core', label: 'Core Practice' },
                        { targetId: 'cs-roadmap', label: 'Roadmap' },
                        { targetId: 'cs-tools', label: 'Tools' },
                        { targetId: 'cs-careers', label: 'Careers' },
                      ] as const
                    ).map((link) => (
                      <button
                        key={link.targetId}
                        type="button"
                        onClick={() => scrollToSection(link.targetId)}
                        className="px-3 sm:px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.14] text-white transition-colors text-center text-[11.5px] sm:text-xs cursor-pointer"
                      >
                        {link.label}
                      </button>
                    ))}
                    </div>
                  </div>
                </div>
                );
                return isShimmerHero ? (
                  <div className="bento-decider-shell" style={{ borderRadius: '13px' }}>
                    {heroInner}
                  </div>
                ) : (
                  heroInner
                );
              })()}

              <FilterToolbar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder={`Search within ${selectedDegree.shortName} (e.g. Python, NPTEL, free tools)...`}
                selectedPricing={selectedPricing}
                selectedTypes={selectedTypes}
                onTogglePricing={togglePricing}
                onToggleType={toggleType}
                onClearAll={clearFilters}
              />
            </div>

            {/* a. Core Practice / Skill Resources */}
            <section className="space-y-5">
              <SectionHeader
                id="cs-core"
                icon={<Compass className="w-4 h-4" aria-hidden="true" />}
                title="Core Practice & Skill Resources"
                description={`Go-to third-party platforms and databases for ${selectedDegree.shortName} students.`}
                countLabel={`${degreeCore.length} of ${selectedDegree.coreResources.length}`}
                reportContext={`${selectedDegree.shortName} — Core Practice`}
              />
              {degreeCore.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {degreeCore.map((res) => (
                    <ResourceCard
                      key={res.id}
                      resource={res}
                      isSaved={savedIds.includes(res.id)}
                      onToggleSave={toggleSave}
                    />
                  ))}
                </div>
              ) : (
                <EmptyResourceState
                  label="Core Practice"
                  onClear={clearFilters}
                  reportContext={`${selectedDegree.shortName} — Core Practice`}
                />
              )}
            </section>

            {/* b. Roadmap / Learning Path */}
            <section className="space-y-4">
              <SectionHeader
                id="cs-roadmap"
                icon={<Layers className="w-4 h-4" aria-hidden="true" />}
                title="Roadmap & Learning Path"
                description="Ordered stage-by-stage progression from fundamentals to advanced work."
                countLabel={`${degreeRoadmap.length} stages`}
                reportContext={`${selectedDegree.shortName} — Roadmap`}
              />
              {degreeRoadmap.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {degreeRoadmap.map((stage) => (
                    <ResourceCard
                      key={stage.id}
                      resource={stage}
                      isSaved={savedIds.includes(stage.id)}
                      onToggleSave={toggleSave}
                      stageHeader={`Stage ${stage.stageNumber} · ${stage.stageLabel}`}
                    />
                  ))}
                </div>
              ) : (
                <EmptyResourceState
                  label="Roadmap"
                  onClear={clearFilters}
                  reportContext={`${selectedDegree.shortName} — Roadmap`}
                />
              )}
            </section>

            {/* c. Tools of the Trade */}
            <section className="space-y-4">
              <SectionHeader
                id="cs-tools"
                icon={<Wrench className="w-4 h-4" aria-hidden="true" />}
                title="Tools of the Trade"
                description="Software, libraries, and platforms commonly used in coursework and labs."
                countLabel={`${degreeTools.length} of ${selectedDegree.tools.length}`}
                reportContext={`${selectedDegree.shortName} — Tools`}
              />
              {degreeTools.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {degreeTools.map((res) => (
                    <ResourceCard
                      key={res.id}
                      resource={res}
                      isSaved={savedIds.includes(res.id)}
                      onToggleSave={toggleSave}
                    />
                  ))}
                </div>
              ) : (
                <EmptyResourceState
                  label="Tools of the Trade"
                  onClear={clearFilters}
                  reportContext={`${selectedDegree.shortName} — Tools`}
                />
              )}
            </section>

            {/* d. Careers & Jobs */}
            <section className="space-y-5">
              <SectionHeader
                id="cs-careers"
                icon={<Briefcase className="w-4 h-4" aria-hidden="true" />}
                title="Careers & Jobs"
                description="Recruiter skill checklist tailored to this degree, paired with verified job boards."
                countLabel={`${degreeCareers.length} job boards`}
                reportContext={`${selectedDegree.shortName} — Careers`}
              />

              {/* Degree-Specific Recruiter Skills Checklist (single card, no nested boxes) */}
              <div className="cs-card-obsidian-sm p-4 sm:p-5 font-sans">
                <div className="relative z-10 space-y-4">
                  <div className="pb-3.5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="font-sans text-[16px] font-bold tracking-[-0.02em] text-white">
                        Skills recruiters look for in {selectedDegree.shortName}
                      </h4>
                      <p className="text-[11px] sm:text-[11.5px] text-zinc-400 mt-0.5">
                        Interactive self-check list — tick off the skills you are comfortable with.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-medium text-zinc-300 tabular-nums shrink-0">
                      {
                        selectedDegree.recruiterSkills.filter(
                          (skill) => checkedSkills[`${selectedDegree.id}:${skill}`]
                        ).length
                      }{' '}
                      / {selectedDegree.recruiterSkills.length} checked
                    </span>
                  </div>

                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {selectedDegree.recruiterSkills.map((skill) => {
                      const checked = Boolean(checkedSkills[`${selectedDegree.id}:${skill}`]);
                      return (
                        <li key={skill}>
                          <button
                            type="button"
                            onClick={() => toggleSkillCheck(selectedDegree.id, skill)}
                            aria-pressed={checked}
                            className={`w-full text-left flex items-start gap-2.5 p-2.5 sm:p-3 rounded-lg border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-white/[0.08] border-white/[0.24] text-white'
                                : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:border-white/[0.18] hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            {checked ? (
                              <CheckSquare className="w-3.5 h-3.5 text-white shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span className={`text-[12.5px] leading-snug ${checked ? 'line-through text-zinc-400' : ''}`}>
                              {skill}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {degreeCareers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {degreeCareers.map((res) => (
                    <ResourceCard
                      key={res.id}
                      resource={res}
                      isSaved={savedIds.includes(res.id)}
                      onToggleSave={toggleSave}
                    />
                  ))}
                </div>
              ) : (
                <EmptyResourceState
                  label="Careers & Jobs"
                  onClear={clearFilters}
                  reportContext={`${selectedDegree.shortName} — Careers`}
                />
              )}
            </section>
        </div>
      ) : (
        /* LANDING VIEW */
        <>
          {/* Opening Hero — Deep Midnight Indigo + Electric Violet-Blue Halftone Glow (copied from IN-HUNT) */}
          <section className="relative overflow-hidden bg-[#04050e] pt-6 pb-20 sm:pt-10 sm:pb-24 lg:pt-12 lg:pb-28">
            {/* Electric Indigo / Violet-Blue Horizon Glow */}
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
                backgroundImage:
                  'radial-gradient(rgba(224, 231, 255, 0.42) 1.25px, transparent 1.25px)',
                backgroundSize: '12px 12px',
                maskImage:
                  'radial-gradient(92% 62% at 50% 86%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, transparent 82%)',
                WebkitMaskImage:
                  'radial-gradient(92% 62% at 50% 86%, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 52%, transparent 82%)',
              }}
            />

            {/* Subtle Bottom Fade into Obsidian Grid */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#09090b] via-transparent to-transparent"
            />

            <div className={`${THEME_CLASSES.container} relative z-10`}>
              {/* Top-left subtle back link */}
              <div className="mb-4 sm:mb-2">
                <button
                  type="button"
                  onClick={() => onNavigatePage('home')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-indigo-100/75 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back to Home</span>
                </button>
              </div>

              <div className="max-w-4xl mx-auto text-center flex flex-col items-center space-y-5 sm:space-y-6">
                {/* Glassmorphic IATX IX Brand Mark */}
                <div className="flex flex-col items-center gap-2.5">
                  <IatxLogo size={48} glow />
                  <p className="font-mono text-[11px] sm:text-xs tracking-[0.14em] uppercase text-indigo-100/80">
                    {BRAND_INFO.platformName}
                    {BRAND_INFO.trademark} · {BRAND_INFO.byline}
                  </p>
                </div>

                {/* Dominant Display Headline with Optional Cutout PNG Tucked Beside */}
                <div className="space-y-3 sm:space-y-4 w-full">
                  {(() => {
                    const cutoutOpt = getCollegeSpaceCutoutOption(
                      collegeSpaceConfig.heroCutoutPng
                    );
                    const cutoutUrl = resolveCollegeSpaceCutoutUrl(
                      collegeSpaceConfig.heroCutoutPng
                    );
                    return (
                      <div className="flex flex-col md:inline-flex md:flex-row items-center justify-center gap-3 sm:gap-5 mx-auto">
                        <h1 className="font-display text-[38px] leading-[1.03] sm:text-6xl lg:text-[68px] font-bold tracking-[-0.035em] text-white [text-wrap:balance] drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)]">
                          College Space
                          <br />
                          Resource Hub
                        </h1>
                        {cutoutUrl && !cutoutImgError && (
                          <img
                            src={cutoutUrl}
                            alt={cutoutOpt.label}
                            referrerPolicy="no-referrer"
                            onError={() => setCutoutImgError(true)}
                            className="pointer-events-none select-none w-28 sm:w-36 lg:w-44 h-auto object-contain shrink-0 drop-shadow-[0_14px_28px_rgba(0,0,0,0.58)]"
                          />
                        )}
                      </div>
                    );
                  })()}
                  <p className="text-[14px] sm:text-[17px] text-indigo-100/85 max-w-xl mx-auto leading-relaxed">
                    A <strong className="text-emerald-300 font-semibold">100% free</strong> curated hub for all {DEGREE_PROGRAMS.length} degree inventories, roadmaps, lab tools &amp; CGPA calculator — by{' '}
                    <span className="text-white font-semibold">
                      {BRAND_INFO.platformName}
                      {BRAND_INFO.trademark}
                    </span>{' '}
                    {BRAND_INFO.byline}.
                  </p>
                </div>

                {/* Centered Frosted Glass Pill CTA + Overlapping Circular IISER Logos Stack */}
                <div className="pt-1 flex flex-col items-center justify-center gap-4 w-full">
                  <button
                    type="button"
                    onClick={() => scrollToSection('college-space-overview')}
                    className="group inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/[0.24] text-sm sm:text-[15px] font-medium text-white backdrop-blur-xl shadow-[0_10px_36px_rgba(67,56,202,0.5),inset_0_1px_0_rgba(255,255,255,0.34)] transition-all cursor-pointer min-h-[46px] whitespace-nowrap"
                  >
                    <span>Explore College Space</span>
                    <ArrowRight
                      className="w-4 h-4 text-indigo-100 group-hover:translate-x-0.5 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </button>

                  {/* Stacked Overlapping Circular IISER Logos (fetched via external links) */}
                  <div className="flex flex-col items-center gap-2.5 max-w-full">
                    <div
                      className="flex flex-wrap md:flex-nowrap items-center justify-center -space-x-2.5 sm:-space-x-3.5 gap-y-2 py-2 px-3 max-w-full"
                      aria-label="All 7 IISER institutes"
                    >
                      {IISER_INSTITUTES.map((inst, idx) => (
                        <IiserCircleAvatar
                          key={inst.id}
                          institute={inst}
                          zIndex={IISER_INSTITUTES.length - idx}
                        />
                      ))}
                    </div>
                    <p className="font-mono text-[10.5px] sm:text-[11px] tracking-[0.06em] text-indigo-100/75">
                      All {IISER_INSTITUTES.length} IISERs · BS-MS, Science &amp; Engineering Pathways
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <div className="w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 pb-11 space-y-6 sm:space-y-8">
            {/* Compact Top Action Row: Circular College Space Toggle (left) + Open Rank Predictor (right) */}
            <section
              id="college-space-overview"
              className="-mt-6 sm:-mt-8 relative z-20 space-y-3"
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-3 p-1.5 sm:p-2 rounded-full sm:rounded-2xl bg-[#0c0d14]/90 border border-white/[0.18] backdrop-blur-2xl shadow-[0_-14px_45px_-16px_rgba(99,102,241,0.55),0_18px_40px_-18px_rgba(0,0,0,0.9)]">
                {/* Left: Circular College Space button on mobile; compact pill toggle on desktop */}
                <button
                  type="button"
                  onClick={() => setToolkitOpen((prev) => !prev)}
                  aria-expanded={toolkitOpen}
                  aria-controls="college-space-toolkit-drawer"
                  aria-label={toolkitOpen ? 'Collapse College Space toolkit' : 'Expand College Space toolkit'}
                  title={toolkitOpen ? 'Collapse Degree Toolkit' : 'Open Degree Toolkit'}
                  className={`inline-flex items-center justify-center sm:justify-start gap-2.5 w-11 h-11 sm:w-auto sm:h-11 sm:pl-1.5 sm:pr-4 rounded-full border transition-all cursor-pointer shrink-0 ${
                    toolkitOpen
                      ? 'bg-indigo-500/25 border-indigo-300/60 text-white shadow-[0_0_20px_rgba(99,102,241,0.35)]'
                      : 'bg-white/[0.08] border-white/[0.16] text-zinc-100 hover:bg-white/[0.14]'
                  }`}
                >
                  <span className="w-8 h-8 rounded-full bg-indigo-500/30 border border-indigo-300/40 flex items-center justify-center text-indigo-100 shrink-0">
                    {toolkitOpen ? (
                      <X className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Compass className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-2">
                    <span className="font-display text-xs sm:text-[13px] font-bold tracking-tight whitespace-nowrap">
                      College Space Toolkit
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-indigo-200/80 whitespace-nowrap">
                      {DEGREE_PROGRAMS.length} Degrees
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-zinc-300 transition-transform duration-200 ${
                        toolkitOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {/* Right: Compact Rank Predictor CTA button */}
                <button
                  type="button"
                  onClick={() => onNavigatePage('rank-predictor')}
                  className="flex-1 sm:flex-initial h-11 inline-flex items-center justify-center gap-2 px-4 sm:px-5 rounded-full sm:rounded-xl bg-white text-zinc-950 font-display text-xs sm:text-[13px] font-bold tracking-tight shadow-[0_0_24px_rgba(255,255,255,0.16)] hover:bg-zinc-100 transition-all cursor-pointer group/rp"
                >
                  <Calculator className="w-4 h-4 text-zinc-800 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">Open Rank Predictor</span>
                  <span className="hidden md:inline font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    · 2027 Marks
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-600 shrink-0 group-hover/rp:translate-x-0.5 transition-transform" aria-hidden="true" />
                </button>
              </div>

              {/* Collapsible Frosted Glass Bezel containing the preserved CSP Card, Controls & Contact Card */}
              {toolkitOpen && (
                <div
                  id="college-space-toolkit-drawer"
                  className="rounded-[20px] sm:rounded-[28px] p-1.5 sm:p-3 bg-gradient-to-b from-white/[0.18] via-white/[0.07] to-white/[0.03] border border-white/[0.24] backdrop-blur-2xl shadow-[0_28px_70px_-20px_rgba(0,0,0,0.95)]"
                >
                  <div className="rounded-[15px] sm:rounded-[20px] bg-[#0a0b10]/95 border border-white/[0.09] p-4 sm:p-6">
                    <div className="flex items-center justify-end mb-3">
                      <button
                        type="button"
                        onClick={() => setToolkitOpen(false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.12] text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-white/[0.12] cursor-pointer"
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                        <span>Collapse</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-center">
                      <div className="lg:col-span-6">
                        <CollegeSpaceHeroArtwork
                          degreeCount={DEGREE_PROGRAMS.length}
                          totalCount={uniqueResourceCount}
                        />
                      </div>

                      <div className="lg:col-span-6 flex flex-col justify-between gap-4 sm:gap-5">
                        <div className="space-y-2">
                          <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-indigo-200/80">
                            {DEGREE_PROGRAMS.length} Degree Workspaces · Open Access
                          </p>
                          <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
                            Jump straight into your degree toolkit
                          </h2>
                          <p className="text-[13px] sm:text-[14px] text-zinc-400 leading-relaxed">
                            Practice platforms, structured roadmaps, lab tools, career boards, and the built-in CGPA/SGPA calculator — open without payment or signup.
                          </p>
                          <div className="pt-2">
                            <DeciderRankPredictorButtons onNavigatePage={onNavigatePage} variant="compact" />
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] sm:flex sm:flex-wrap sm:gap-2.5 sm:p-0 sm:bg-transparent sm:border-0">
                          <button
                            type="button"
                            onClick={() => {
                              setLandingView('degrees');
                              clearFilters();
                              setToolkitOpen(false);
                            }}
                            className={`px-2.5 sm:px-4 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer text-center ${
                              landingView === 'degrees' && !isGlobalFiltering
                                ? 'bg-white text-[#09090b] hover:bg-zinc-200'
                                : 'bg-transparent sm:bg-white/[0.06] text-zinc-300 sm:text-zinc-200 border-0 sm:border sm:border-white/[0.14] hover:bg-white/[0.12]'
                            }`}
                          >
                            <span className="sm:hidden">Degrees ({DEGREE_PROGRAMS.length})</span>
                            <span className="hidden sm:inline">All Degrees ({DEGREE_PROGRAMS.length})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLandingView('common');
                              clearFilters();
                              setToolkitOpen(false);
                            }}
                            className={`px-2.5 sm:px-4 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer text-center ${
                              landingView === 'common' && !isGlobalFiltering
                                ? 'bg-white text-[#09090b] hover:bg-zinc-200'
                                : 'bg-transparent sm:bg-white/[0.06] text-zinc-300 sm:text-zinc-200 border-0 sm:border sm:border-white/[0.14] hover:bg-white/[0.12]'
                            }`}
                          >
                            <span className="sm:hidden">Common ({COMMON_RESOURCES.length})</span>
                            <span className="hidden sm:inline">Common to All Branches ({COMMON_RESOURCES.length})</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setLandingView('saved');
                              clearFilters();
                              setToolkitOpen(false);
                            }}
                            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer text-center ${
                              landingView === 'saved' && !isGlobalFiltering
                                ? 'bg-white text-[#09090b] hover:bg-zinc-200'
                                : 'bg-transparent sm:bg-white/[0.06] text-zinc-300 sm:text-zinc-200 border-0 sm:border sm:border-white/[0.14] hover:bg-white/[0.12]'
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Saved ({savedIds.length})</span>
                          </button>
                        </div>

                        {/* Compact Contact Us Card with Smaller Rounded-Rectangle Portrait */}
                        <div className="cs-card-obsidian-sm p-3.5 sm:p-4 flex items-center justify-between gap-3.5">
                          <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border border-white/20 bg-zinc-900 shrink-0 shadow-md">
                              {!contactImgError ? (
                                <img
                                  src={CHANNEL.mentorAvatarUrl}
                                  alt={CHANNEL.creatorName}
                                  referrerPolicy="no-referrer"
                                  onError={() => setContactImgError(true)}
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center font-display text-sm font-bold text-white">
                                  AJ
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                                Contact Us
                              </span>
                              <div className="flex items-center gap-1.5 min-w-0">
                                <p className="font-display text-[15px] sm:text-base font-bold text-white tracking-tight truncate">
                                  {CHANNEL.creatorName}
                                </p>
                                <BadgeCheck className="w-3.5 h-3.5 text-white fill-zinc-700 shrink-0" aria-hidden="true" />
                              </div>
                              <p className="text-[11px] text-zinc-400 truncate">
                                Suggest resources or report links
                              </p>
                            </div>
                          </div>

                          <a
                            href={`mailto:${COLLEGE_SPACE_CONTACT_EMAIL}?subject=College%20Space%20Feedback%20%2F%20Resource%20Suggestion`}
                            className="relative z-10 cs-btn-silver px-3 py-2 text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0"
                          >
                            <Mail className="w-3 h-3" aria-hidden="true" />
                            <span>Email</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* GLOBAL SEARCH / FILTER RESULTS */}
            {isGlobalFiltering && (
              <section className="space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                    <span className="text-zinc-300 font-medium">Search &amp; Filters active</span>
                    <button
                      type="button"
                      onClick={handleCloseSearch}
                      className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Collapse search</span>
                    </button>
                  </div>
                  <FilterToolbar
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    searchPlaceholder='Search across all degrees, tools & courses (e.g. "Python", "BLAST", "AutoCAD", "resume")...'
                    selectedPricing={selectedPricing}
                    selectedTypes={selectedTypes}
                    onTogglePricing={togglePricing}
                    onToggleType={toggleType}
                    onClearAll={clearFilters}
                  />
                </div>

                <SectionHeader
                  icon={<Search className="w-4 h-4" aria-hidden="true" />}
                  title="Search Results"
                  description="Matching resources across all degree programs, common tools, and career portals."
                  countLabel={`${globalResults.length} found`}
                  reportContext="Global Search"
                />
                {globalResults.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {globalResults.map((item) => (
                      <ResourceCard
                        key={`${item.resource.id}-${item.sourceLabel}`}
                        resource={item.resource}
                        isSaved={savedIds.includes(item.resource.id)}
                        onToggleSave={toggleSave}
                        contextLabel={`${item.sourceLabel} · ${item.sectionLabel}`}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyResourceState
                    label="all degrees"
                    onClear={clearFilters}
                    reportContext="Global Search"
                  />
                )}
              </section>
            )}

            {/* SAVED RESOURCES VIEW */}
            {!isGlobalFiltering && landingView === 'saved' && (
              <section className="space-y-5">
                <SectionHeader
                  icon={<Bookmark className="w-4 h-4" aria-hidden="true" />}
                  title="My Saved Resources"
                  description={
                    uid
                      ? 'Synced privately to your account across every degree program.'
                      : 'Bookmarks saved in your browser. Sign in to sync across devices.'
                  }
                  countLabel={`${savedEntries.length} saved`}
                  reportContext="Saved Resources"
                />
                {savedEntries.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {savedEntries.map((item) => (
                      <ResourceCard
                        key={item.resource.id}
                        resource={item.resource}
                        isSaved={true}
                        onToggleSave={toggleSave}
                        contextLabel={`${item.sourceLabel} · ${item.sectionLabel}`}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="cs-card-obsidian-sm p-8 text-center">
                    <div className="relative z-10 space-y-2.5">
                      <p className="font-display text-base font-bold text-white">
                        No saved resources yet
                      </p>
                      <p className="text-xs text-zinc-400 max-w-md mx-auto">
                        Click the bookmark icon on any card to build your personal college toolkit.{' '}
                        {uid ? 'Synced privately to your account.' : 'Sign in to sync across devices.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setLandingView('degrees')}
                        className="cs-btn-silver px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Explore Degrees
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* COMMON TO ALL BRANCHES FOCUSED VIEW */}
            {!isGlobalFiltering && landingView === 'common' && (
              <section className="space-y-5">
                <SectionHeader
                  icon={<Layers className="w-4 h-4" aria-hidden="true" />}
                  title="Common to All Branches"
                  description="Cross-cutting MOOC platforms, citation managers, LaTeX editors, writing assistants, and internship portals every student needs."
                  countLabel={`${filteredCommon.length} tools`}
                  reportContext="Common to All Branches"
                />
                {filteredCommon.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {filteredCommon.map((res) => (
                      <ResourceCard
                        key={res.id}
                        resource={res}
                        isSaved={savedIds.includes(res.id)}
                        onToggleSave={toggleSave}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyResourceState
                    label="Common to All Branches"
                    onClear={clearFilters}
                    reportContext="Common to All Branches"
                  />
                )}
              </section>
            )}

            {/* DEGREES GRID (DEFAULT LANDING VIEW) */}
            {!isGlobalFiltering && landingView === 'degrees' && (
              <>
                <section className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-white/[0.08]">
                    <div>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                        Browse by Degree
                      </h2>
                      <p className="text-sm text-zinc-400 mt-1">
                        Every program opens the same structured workspace: Practice, Roadmap, Tools, and Careers.
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-start sm:self-end">
                      <span className="font-mono text-xs text-zinc-500 tabular-nums hidden sm:inline">
                        {DEGREE_PROGRAMS.length} programs
                      </span>

                      {!isSearchOpen && (
                        <button
                          type="button"
                          onClick={() => setIsSearchOpen(true)}
                          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.14] text-xs font-medium text-zinc-200 hover:text-white transition-all duration-200 cursor-pointer shadow-sm group"
                          aria-label="Open search bar in Browse by Degree"
                        >
                          <Search className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" aria-hidden="true" />
                          <span>Search resources...</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isSearchOpen && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                        <span className="text-zinc-300 font-medium">Filter degrees &amp; resources</span>
                        <button
                          type="button"
                          onClick={handleCloseSearch}
                          className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Collapse search</span>
                        </button>
                      </div>

                      <FilterToolbar
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        searchPlaceholder='Search across all degrees, tools & courses (e.g. "Python", "BLAST", "AutoCAD", "resume")...'
                        selectedPricing={selectedPricing}
                        selectedTypes={selectedTypes}
                        onTogglePricing={togglePricing}
                        onToggleType={toggleType}
                        onClearAll={clearFilters}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {DEGREE_PROGRAMS.map((degree) => (
                      <DegreeProgramCard
                        key={degree.id}
                        degree={degree}
                        cardTheme={resolveDegreeCardTheme(
                          degree.id,
                          collegeSpaceConfig.degreeCardThemes
                        )}
                        onOpen={handleOpenDegree}
                      />
                    ))}
                  </div>
                </section>

                {/* Preview access band to Common to All Branches + Built-in Calculator */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 cs-card-obsidian p-4 sm:p-5 flex flex-col justify-between font-sans">
                    <div className="relative z-10 flex flex-col justify-between flex-1 gap-4">
                      <div className="space-y-2">
                        <div className="space-y-0.5">
                          <h2 className="font-sans text-[22px] sm:text-[24px] font-bold text-white tracking-[-0.025em]">
                            Common to All Branches
                          </h2>
                          <p className="text-[11px] text-zinc-400">
                            Cross-cutting Utilities · Universal Student Kit
                          </p>
                        </div>

                        <div className="flex items-baseline gap-1.5 pt-0.5">
                          <span className="font-sans text-[24px] font-bold text-white leading-none tracking-[-0.03em] tabular-nums">
                            {COMMON_RESOURCES.length}
                          </span>
                          <span className="text-[11px] font-medium text-zinc-400">
                            /universal essentials
                          </span>
                        </div>

                        <p className="text-[11.5px] text-zinc-400 leading-snug max-w-xl">
                          NPTEL, SWAYAM, Google Scholar, Zotero, Overleaf, Internshala, Unstop, WolframAlpha, and Anki in one place.
                        </p>
                      </div>

                      <div className="space-y-3.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLandingView('common');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="cs-btn-silver w-full min-h-[36px] px-4 py-1.5 text-[12px] font-semibold tracking-tight inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span>Open Common Tools ({COMMON_RESOURCES.length})</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        <ul className="space-y-1.5 text-[11px]">
                          <li className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-full bg-white/[0.11] text-zinc-200 flex items-center justify-center shrink-0">
                              <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <span className="text-zinc-200">
                              MOOCs &amp; Lectures <span className="text-zinc-500">for all branches</span>
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-full bg-white/[0.08] text-zinc-400 flex items-center justify-center shrink-0">
                              <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <span className="text-zinc-400">
                              LaTeX, Citations &amp; Internships
                            </span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-5 cs-card-obsidian p-4 sm:p-5 flex flex-col justify-between font-sans">
                    <div className="relative z-10 flex flex-col justify-between flex-1 gap-4">
                      <div className="space-y-2">
                        <div className="space-y-0.5">
                          <h2 className="font-sans text-[22px] sm:text-[24px] font-bold text-white tracking-[-0.025em]">
                            Built-in CGPA Calculator
                          </h2>
                          <p className="text-[11px] text-zinc-400">
                            Offline Utility · Browser-based
                          </p>
                        </div>

                        <div className="flex items-baseline gap-1.5 pt-0.5">
                          <span className="font-sans text-[24px] font-bold text-white leading-none tracking-[-0.03em] tabular-nums">
                            3
                          </span>
                          <span className="text-[11px] font-medium text-zinc-400">
                            /built-in modes (SGPA, CGPA, %)
                          </span>
                        </div>

                        <p className="text-[11.5px] text-zinc-400 leading-snug">
                          Compute SGPA, cumulative CGPA, and estimated percentage using your university&apos;s own formula right below.
                        </p>
                      </div>

                      <div className="space-y-3.5">
                        <button
                          type="button"
                          onClick={() => scrollToSection('cs-landing-calc')}
                          className="cs-btn-silver w-full min-h-[36px] px-4 py-1.5 text-[12px] font-semibold tracking-tight inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Jump to Calculator</span>
                        </button>

                        <ul className="space-y-1.5 text-[11px]">
                          <li className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-full bg-white/[0.11] text-zinc-200 flex items-center justify-center shrink-0">
                              <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <span className="text-zinc-200">
                              100% Private <span className="text-zinc-500">no login needed</span>
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <span className="w-3.5 h-3.5 rounded-full bg-white/[0.08] text-zinc-400 flex items-center justify-center shrink-0">
                              <Check className="w-2 h-2" strokeWidth={2.5} aria-hidden="true" />
                            </span>
                            <span className="text-zinc-400">
                              Configurable university offset &amp; scale
                            </span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </section>

                <section id="cs-landing-calc" className="space-y-5 scroll-mt-24">
                  <SectionHeader
                    icon={<Calculator className="w-4 h-4" aria-hidden="true" />}
                    title="CGPA / SGPA Calculator"
                    description="Compute semester SGPA, overall CGPA, and percentage estimates offline without creating an account."
                    reportContext="CGPA Calculator"
                  />
                  <CgpaCalculator />
                </section>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
