import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { NsicgpSiteConfig } from '../components/NsicgpConfigProvider';
import { publicAsset } from '../data/channelData';

export type PeakActiveViewMode = 'default' | 'peak';

export type NsicgpStatsCardThemeId =
  | 'default'
  | 'matte-obsidian-green-shimmer'
  | 'frosted-glass';

export const NSICGP_STATS_CARD_THEME_OPTIONS: {
  id: NsicgpStatsCardThemeId;
  label: string;
  description: string;
}[] = [
  {
    id: 'matte-obsidian-green-shimmer',
    label: 'Matte Obsidian Green Shimmer',
    description: 'Deep matte charcoal with rotating emerald rim shimmer, gliding sheen & soft green aura.',
  },
  {
    id: 'frosted-glass',
    label: 'Frosted Glass',
    description: 'Translucent obsidian glass with heavy backdrop blur and crisp luminous white edges.',
  },
  {
    id: 'default',
    label: 'Default Obsidian',
    description: 'Original flat dark #101115 surface with subtle hairline border.',
  },
];

export function sanitizeNsicgpStatsCardTheme(raw: unknown): NsicgpStatsCardThemeId {
  if (raw === 'default' || raw === 'frosted-glass' || raw === 'matte-obsidian-green-shimmer') {
    return raw;
  }
  return 'matte-obsidian-green-shimmer';
}

export interface PeakPerkItem {
  id: string;
  title: string;
  description: string;
  imagePath: string;
  visible: boolean;
  order: number;
}

export interface PeakImportantRound {
  id: string;
  name: string;
  startIsoIst: string;
  endIsoIst: string;
  note: string;
  link?: string;
}

export interface PeakExamTabUpdate {
  id: string;
  category: string;
  title: string;
  description: string;
  dateInfo: string;
  tabCategory: 'iat' | 'nest' | 'jee' | 'all';
  isCurrentRound?: boolean;
  isPinned?: boolean;
  expiryIsoIst?: string;
}

export interface HeroActionButtonConfig {
  id: 'free-checklists' | 'enroll-primary' | 'free-vs-paid' | 'custom';
  label: string;
  visible: boolean;
  style:
    | 'primary-green'
    | 'shimmer-emerald'
    | 'shimmer-white'
    | 'dark-outline'
    | 'muted-outline'
    | 'compact-subtle'
    | 'amber-glass'
    | 'cyan-glass';
  action: 'enroll_popup' | 'subscription' | 'scroll_cards' | 'booking_modal' | 'external' | 'none';
  externalUrl?: string;
  order: number;
}

export interface PeakCounsellingConfig {
  activeView: PeakActiveViewMode;
  schedule: {
    enabled: boolean;
    startIsoIst: string;
    endIsoIst: string;
  };
  announcementBar: {
    enabled: boolean;
    text: string;
    linkUrl: string;
    colorScheme: 'amber' | 'emerald' | 'crimson' | 'blue' | 'purple';
    startIsoIst: string;
    endIsoIst: string;
  };
  hero: {
    headline: string;
    subtitle: string;
    priceTimingStrip: {
      priceLabelText: string;
      badge1: string;
      badge2: string;
    };
    buttons: HeroActionButtonConfig[];
  };
  toolsBanner: {
    position: 'hero' | 'below_cards';
    visible: boolean;
    title: string;
    subtitle: string;
  };
  heroRight: {
    statsCardTheme?: NsicgpStatsCardThemeId;
    statusCardLeft: {
      heading: string;
      subtext: string;
    };
    statusCardRight: {
      heading: string;
      subtext: string;
      action: 'enroll_popup' | 'booking_modal' | 'subscription';
    };
    statsFooterLabel: string;
    extraStats: Array<{
      id: string;
      value: string;
      label: string;
      visible: boolean;
    }>;
    mentor: {
      title: string;
      bio: string;
      mentoringCount: string;
    };
  };
  programDropdown: {
    visible: boolean;
    defaultOpen: boolean;
    position: 'hero' | 'below_tools';
    pass001ImmediateDelivery: boolean;
    whatYouGetSubtitle: string;
    availabilityText: string;
    conversionCard: {
      heading: string;
      subtitle: string;
      buttonLabel: string;
      action: 'enroll_popup' | 'subscription' | 'booking_modal';
    };
  };
  cardsPriority: {
    order: string[];
    cardOverrides: Record<
      string,
      {
        kicker?: string;
        subtitle?: string;
        highlight?: string;
        highlightSub?: string;
        ctaLabel?: string;
        action?: 'enroll_popup' | 'subscription' | 'modal' | 'external';
      }
    >;
    nestEoiWindow: {
      startIsoIst: string;
      endIsoIst: string;
    };
    importantDates: {
      datesAnnounced: boolean;
      rounds: PeakImportantRound[];
    };
  };
  examTabs: PeakExamTabUpdate[];
  enrollPopup: {
    enabledInDefault: boolean;
    heading: string;
    subheading: string;
    staggerDelayMs: number;
    blurStrength: 'sm' | 'md' | 'lg' | 'xl';
    buttonLabel: string;
    perks: PeakPerkItem[];
  };
  publishedAt?: unknown;
  publishedBy?: string;
  previousVersion?: unknown;
}

export const DEFAULT_PEAK_PERKS: PeakPerkItem[] = [
  {
    id: 'perk-telegram-discord',
    title: 'Telegram & Discord Community',
    description: 'Private batch channels for live queries, round alerts, and peer support.',
    imagePath: 'assets/aistudio/Bright_Classroom_Lecture_Scene__1__92ad65fd.png',
    visible: true,
    order: 1,
  },
  {
    id: 'perk-choice-pdf',
    title: 'Personalized Preference Order Sheet',
    description: 'Custom choice filling PDF tailored to your IAT score, home state, and program preferences.',
    imagePath: 'assets/aistudio/image_b4c4dd88.png',
    visible: true,
    order: 2,
  },
  {
    id: 'perk-iiser-handbooks',
    title: 'Counselling & IISER Handbooks',
    description: 'Step-by-step Freeze vs. Float decision guide and pre-registration document checklist.',
    imagePath: 'assets/aistudio/IISER_Administrative_Complex_Sticker_Illustration_daff7c0a.png',
    visible: true,
    order: 3,
  },
  {
    id: 'perk-career-ml',
    title: 'Post-IISER Career & ML Community',
    description: 'Higher studies and industry roadmaps with free access to our Machine Learning cohort.',
    imagePath: 'assets/aistudio/Cheering_Graduate_with_Diploma__1__5dff88d1.png',
    visible: true,
    order: 4,
  },
  {
    id: 'perk-mentor-guidance',
    title: 'Direct Mentor Guidance (Anand Jana)',
    description: 'Personally verified guidance throughout rounds and campus physical reporting.',
    imagePath: 'assets/aistudio/Golden_Star_Award_Badge_Sticker__1__8d1b4f4a.png',
    visible: true,
    order: 5,
  },
];

export const DEFAULT_PEAK_COUNSELLING_CONFIG: PeakCounsellingConfig = {
  activeView: 'default',
  schedule: {
    enabled: false,
    startIsoIst: '2027-06-01T00:00:00+05:30',
    endIsoIst: '2027-08-15T23:59:59+05:30',
  },
  announcementBar: {
    enabled: false,
    text: 'Round 1 Seat Acceptance Window is open! Check decision form deadlines at iiseradmission.in',
    linkUrl: 'https://www.iiseradmission.in',
    colorScheme: 'emerald',
    startIsoIst: '',
    endIsoIst: '',
  },
  hero: {
    headline: 'NSICGP Counselling Help Program',
    subtitle:
      'Free IAT & NEST checklists and official portal shortcuts are open below for everyone. For the separate paid NSICGP Starter Package, Season 2 advance booking is open at {price}. Counselling begins 7 June 2027.',
    priceTimingStrip: {
      priceLabelText: '{price} paid guide (one-time)',
      badge1: 'Season 2 advance booking is open at {price}',
      badge2: 'Counselling begins 7 June 2027',
    },
    buttons: [
      {
        id: 'free-checklists',
        label: 'Free Guides & Checklists',
        visible: true,
        style: 'shimmer-emerald',
        action: 'scroll_cards',
        order: 1,
      },
      {
        id: 'enroll-primary',
        label: 'Season 2 Booking',
        visible: true,
        style: 'shimmer-white',
        action: 'booking_modal',
        order: 2,
      },
      {
        id: 'free-vs-paid',
        label: 'Free vs. Paid Guide',
        visible: true,
        style: 'primary-green',
        action: 'subscription',
        order: 3,
      },
    ],
  },
  toolsBanner: {
    position: 'below_cards',
    visible: true,
    title: 'IAT Counselling & Admission Tools',
    subtitle: 'Check your projected exam rank and build a personalized IISER choice-filling preference order.',
  },
  heroRight: {
    statsCardTheme: 'matte-obsidian-green-shimmer',
    statusCardLeft: {
      heading: 'Season 1 · 2026',
      subtext: 'Completed · 35+ mentored',
    },
    statusCardRight: {
      heading: 'Season 2 · 2027',
      subtext: 'Advance booking open · 7 June',
      action: 'booking_modal',
    },
    statsFooterLabel: 'NSICGP · Season 1 Track Record',
    extraStats: [],
    mentor: {
      title: 'Program Mentor · NSICGP Season 1 & 2',
      bio: 'Personally mentored 35+ students through Season 1 preference orders, document verification & admission rounds.',
      mentoringCount: '35+',
    },
  },
  programDropdown: {
    visible: true,
    defaultOpen: false,
    position: 'below_tools',
    pass001ImmediateDelivery: false,
    whatYouGetSubtitle:
      'Season 2 advance booking is open at {price}. Counselling begins 7 June 2027 — what the Starter Package covers:',
    availabilityText:
      'Season 2 advance booking is open at {price}. Counselling begins 7 June 2027. Students can complete advance booking via the Google Form on the Subscription page and receive group invites and guide materials by email after verification. Meanwhile, all 8 counselling checklists below and all 10 College Space degrees remain completely free.',
    conversionCard: {
      heading: 'Season 2 advance booking is open at {price}',
      subtitle:
        'Season 2 advance booking is open at {price}. Counselling begins 7 June 2027. Book via the Subscription page or compare Free vs. Paid Guide details.',
      buttonLabel: 'Season 2 Booking',
      action: 'booking_modal',
    },
  },
  cardsPriority: {
    order: [
      'iat-process',
      'paid-support',
      'iat-documents',
      'decision-form',
      'nest-eoi',
      'nest-counselling',
      'eligibility',
      'important-dates',
      'fee-scholarships',
    ],
    cardOverrides: {},
    nestEoiWindow: {
      startIsoIst: '2027-07-05T09:00:00+05:30',
      endIsoIst: '2027-07-15T18:00:00+05:30',
    },
    importantDates: {
      datesAnnounced: true,
      rounds: [
        {
          id: 'r1',
          name: 'Round 1 Seat Allocation',
          startIsoIst: '2027-07-12T10:00:00+05:30',
          endIsoIst: '2027-07-16T17:00:00+05:30',
          note: 'SAF Payment & Decision Form submission window.',
        },
        {
          id: 'r2',
          name: 'Round 2 Seat Allocation',
          startIsoIst: '2027-07-20T10:00:00+05:30',
          endIsoIst: '2027-07-24T17:00:00+05:30',
          note: 'First Float upgrade round across all 7 IISERs.',
        },
      ],
    },
  },
  examTabs: [
    {
      id: 'tab-iat-1',
      tabCategory: 'iat',
      category: 'IAT ADMISSIONS',
      title: 'IAT Application & Counselling Process Guide',
      description: 'Complete walkthrough of IAT registration, preference ordering, and eligibility checks for all 7 IISERs, IISc, and participating BS programs.',
      dateInfo: 'Check official timeline at iiseradmission.in',
    },
    {
      id: 'tab-iat-2',
      tabCategory: 'iat',
      category: 'IAT PREP',
      title: 'IAT Preparation Strategy and Study Plan',
      description: 'High-yield topic focus, PCB/PCM balancing strategy, and mock analysis workflow shared on Anand IISERwallah.',
      dateInfo: 'Updated regularly during admission season',
    },
    {
      id: 'tab-nest-1',
      tabCategory: 'nest',
      category: 'NEST EXAM',
      title: 'NEST Pattern, Syllabus & Cutoff Breakdown',
      description: 'Understand best-three-of-four scoring, section-wise qualification, and how EOI registration works for NISER & UM-DAE CEBS.',
      dateInfo: 'Verify official schedule on nestexam.in',
    },
    {
      id: 'tab-nest-2',
      tabCategory: 'nest',
      category: 'NEST COUNSELLING',
      title: 'Post-NEST EOI & Merit List Checklist',
      description: 'Keep your documents, category certificates, and portal alerts ready before merit invitations open.',
      dateInfo: 'Post-result admission window',
    },
    {
      id: 'tab-jee-1',
      tabCategory: 'jee',
      category: 'JEE MAIN',
      title: 'Using JEE Main Score for Research Admissions',
      description: 'Review how JEE Main ranks pair with institute-specific pathways alongside IAT and NEST backup options.',
      dateInfo: 'Session 1 & Session 2 cycles',
    },
    {
      id: 'tab-jee-2',
      tabCategory: 'jee',
      category: 'JEE ADVANCED',
      title: 'IISc Bangalore, IIT Madras & IIT Guwahati Routes',
      description: 'Compare B.Sc. (Research), B.Tech, and interdisciplinary science programs across top IITs and IISc.',
      dateInfo: 'Annual JoSAA & institute portals',
    },
    {
      id: 'tab-all-1',
      tabCategory: 'all',
      category: 'FREE vs PAID GUIDE',
      title: 'Free Resources vs. NSICGP Paid Guide',
      description: 'All 10 College Space degree inventories, the 12-campus directory, and IAT/NEST checklists are free. For NSICGP, Season 2 advance booking is open at {price}. Counselling begins 7 June 2027.',
      dateInfo: 'Counselling begins 7 June 2027',
    },
  ],
  enrollPopup: {
    enabledInDefault: false,
    heading: 'Join NSICGP Live Counselling',
    subheading: 'Get everything you need for IISER choice-filling, seat allocation rounds, and community guidance.',
    staggerDelayMs: 250,
    blurStrength: 'md',
    buttonLabel: 'ENROLL NOW',
    perks: DEFAULT_PEAK_PERKS,
  },
};

/**
 * Pre-filled Almighty Peak Preset:
 * All optimal high-conversion settings applied automatically in 1 click.
 */
export function getAlmightyPeakPreset(current?: PeakCounsellingConfig): PeakCounsellingConfig {
  const base = current ? JSON.parse(JSON.stringify(current)) : JSON.parse(JSON.stringify(DEFAULT_PEAK_COUNSELLING_CONFIG));

  return {
    ...base,
    activeView: 'peak',
    hero: {
      headline: 'NSICGP Counselling Help Program',
      subtitle:
        'Live NSICGP Counselling assistance is now active for {price}. Get your personalized preference order, decision guidance across all rounds, and private community access.',
      priceTimingStrip: {
        priceLabelText: '{price} one-time complete guidance',
        badge1: 'Live Counselling Active · Season 2',
        badge2: 'Immediate Batch Onboarding',
      },
      buttons: [
        {
          id: 'enroll-primary',
          label: 'Enroll Now',
          visible: true,
          style: 'primary-green',
          action: 'enroll_popup',
          order: 1,
        },
        {
          id: 'free-checklists',
          label: 'Free Guides & Checklists',
          visible: true,
          style: 'muted-outline',
          action: 'scroll_cards',
          order: 2,
        },
        {
          id: 'free-vs-paid',
          label: 'Free vs. Paid Guide',
          visible: true,
          style: 'compact-subtle',
          action: 'subscription',
          order: 3,
        },
      ],
    },
    toolsBanner: {
      position: 'hero',
      visible: true,
      title: 'IAT Counselling & Admission Tools',
      subtitle: 'Check your projected exam rank and build a personalized IISER choice-filling preference order.',
    },
    heroRight: {
      ...base.heroRight,
      statusCardRight: {
        heading: 'Counselling Live Now',
        subtext: 'Join Active Batch · Immediate Access',
        action: 'enroll_popup',
      },
    },
    programDropdown: {
      ...base.programDropdown,
      defaultOpen: false,
      position: 'below_tools',
      whatYouGetSubtitle:
        'NSICGP Counselling is live at {price}. What is included in your complete guidance package:',
      conversionCard: {
        heading: 'NSICGP Counselling is live now at {price}',
        subtitle:
          'Join the active batch today to lock your preference order, verify your certificates, and access private Telegram & Discord communities.',
        buttonLabel: 'Enroll in NSICGP ({price})',
        action: 'enroll_popup',
      },
    },
    cardsPriority: {
      ...base.cardsPriority,
      order: [
        'paid-support',
        'decision-form',
        'iat-documents',
        'iat-process',
        'nest-counselling',
        'nest-eoi',
        'eligibility',
        'important-dates',
        'fee-scholarships',
      ],
      cardOverrides: {
        'paid-support': {
          kicker: 'Live Program · Active Now',
          subtitle: 'Complete personalized choice filling, round-by-round support & Discord/Telegram access.',
          highlight: '{price}',
          highlightSub: 'Counselling live · Immediate batch onboarding',
          ctaLabel: 'Enroll Now',
          action: 'enroll_popup',
        },
      },
    },
    enrollPopup: {
      ...base.enrollPopup,
      heading: 'Join NSICGP Live Counselling',
      subheading: 'Get everything you need for IISER choice-filling, seat allocation rounds, and community guidance.',
      buttonLabel: 'ENROLL NOW',
      perks: base.enrollPopup?.perks?.length ? base.enrollPopup.perks : DEFAULT_PEAK_PERKS,
    },
  };
}

/**
 * Placeholder resolution replacing {price}, {startDate}, and {buttonLabel}
 */
export function resolvePlaceholders(
  text: string,
  nsicgpConfig: NsicgpSiteConfig
): string {
  if (!text) return '';
  const priceLabel = `₹${nsicgpConfig.priceInr}`;
  const buttonLabel = nsicgpConfig.buttonMode === 'book_now' ? 'Book Now' : 'Advance Book';

  return text
    .replace(/\{price\}/g, priceLabel)
    .replace(/\{buttonLabel\}/g, buttonLabel)
    .replace(/\{startDate\}/g, '7 June 2027');
}

/**
 * Determine if Peak View should be active right now:
 * Evaluates either master activeView === 'peak' OR scheduled time window in IST.
 */
export function isPeakViewActive(config: PeakCounsellingConfig): boolean {
  if (config.activeView === 'peak') {
    return true;
  }
  if (!config.schedule?.enabled) {
    return false;
  }
  try {
    const now = Date.now();
    const start = config.schedule.startIsoIst ? new Date(config.schedule.startIsoIst).getTime() : 0;
    const end = config.schedule.endIsoIst ? new Date(config.schedule.endIsoIst).getTime() : Infinity;
    return now >= start && now <= end;
  } catch {
    return false;
  }
}

/**
 * Check if the urgent announcement bar is actively within its valid time window.
 */
export function isAnnouncementBarActive(config: PeakCounsellingConfig): boolean {
  if (!config.announcementBar?.enabled || !config.announcementBar?.text?.trim()) {
    return false;
  }
  const now = Date.now();
  try {
    if (config.announcementBar.startIsoIst) {
      const start = new Date(config.announcementBar.startIsoIst).getTime();
      if (now < start) return false;
    }
    if (config.announcementBar.endIsoIst) {
      const end = new Date(config.announcementBar.endIsoIst).getTime();
      if (now > end) return false;
    }
    return true;
  } catch {
    return true;
  }
}

/**
 * Compute NEST EOI Status based on date window (Upcoming / Open / Closed)
 */
export function resolveNestEoiStatus(window?: { startIsoIst: string; endIsoIst: string }): {
  status: 'Upcoming' | 'Open' | 'Closed';
  label: string;
} {
  if (!window?.startIsoIst || !window?.endIsoIst) {
    return { status: 'Open', label: 'Registration Open' };
  }
  const now = Date.now();
  try {
    const start = new Date(window.startIsoIst).getTime();
    const end = new Date(window.endIsoIst).getTime();
    if (now < start) {
      return { status: 'Upcoming', label: 'Registration Upcoming' };
    }
    if (now > end) {
      return { status: 'Closed', label: 'Registration Closed' };
    }
    return { status: 'Open', label: 'Registration Open' };
  } catch {
    return { status: 'Open', label: 'Registration Open' };
  }
}

const STORAGE_KEY = 'iatx_peak_counselling_config_v1';
const DRAFT_STORAGE_KEY = 'iatx_peak_counselling_draft_v1';

/**
 * Load published peak counselling config from Firestore, with localStorage and safe fallback.
 */
export async function loadPeakCounsellingConfig(): Promise<PeakCounsellingConfig> {
  const path = 'siteConfig/peakCounselling';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'peakCounselling'));
    if (snap.exists()) {
      const data = snap.data() as Partial<PeakCounsellingConfig>;
      const merged: PeakCounsellingConfig = {
        ...DEFAULT_PEAK_COUNSELLING_CONFIG,
        ...data,
        hero: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.hero,
          ...(data.hero || {}),
        },
        heroRight: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.heroRight,
          ...(data.heroRight || {}),
          statsCardTheme: sanitizeNsicgpStatsCardTheme(data.heroRight?.statsCardTheme),
        },
        programDropdown: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.programDropdown,
          ...(data.programDropdown || {}),
        },
        cardsPriority: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.cardsPriority,
          ...(data.cardsPriority || {}),
        },
        enrollPopup: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.enrollPopup,
          ...(data.enrollPopup || {}),
          perks: data.enrollPopup?.perks?.length
            ? data.enrollPopup.perks
            : DEFAULT_PEAK_PERKS,
        },
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  // Fallback to cached version
  try {
    const cached = localStorage.getItem(STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as PeakCounsellingConfig;
      return {
        ...parsed,
        heroRight: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.heroRight,
          ...(parsed.heroRight || {}),
          statsCardTheme: sanitizeNsicgpStatsCardTheme(parsed.heroRight?.statsCardTheme),
        },
      };
    }
  } catch {
    // ignore
  }

  return DEFAULT_PEAK_COUNSELLING_CONFIG;
}

/**
 * Load draft peak counselling config (admin only)
 */
export async function loadPeakCounsellingDraft(): Promise<PeakCounsellingConfig> {
  const path = 'siteConfig/peakCounsellingDraft';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'peakCounsellingDraft'));
    if (snap.exists()) {
      const data = snap.data() as PeakCounsellingConfig;
      return {
        ...data,
        heroRight: {
          ...DEFAULT_PEAK_COUNSELLING_CONFIG.heroRight,
          ...(data.heroRight || {}),
          statsCardTheme: sanitizeNsicgpStatsCardTheme(data.heroRight?.statsCardTheme),
        },
      };
    }
  } catch {
    // ignore draft fetch errors
  }

  try {
    const cachedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (cachedDraft) {
      return JSON.parse(cachedDraft);
    }
  } catch {
    // ignore
  }

  return await loadPeakCounsellingConfig();
}

/**
 * Save draft peak counselling config (admin only)
 */
export async function adminSavePeakCounsellingDraft(
  draft: PeakCounsellingConfig
): Promise<void> {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore
  }
  const path = 'siteConfig/peakCounsellingDraft';
  try {
    await setDoc(doc(db, 'siteConfig', 'peakCounsellingDraft'), draft, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Publish peak counselling config (admin only)
 */
export async function adminPublishPeakCounsellingConfig(
  adminUid: string,
  config: PeakCounsellingConfig
): Promise<PeakCounsellingConfig> {
  const path = 'siteConfig/peakCounselling';
  let previous: PeakCounsellingConfig | null = null;
  try {
    const currentSnap = await getDoc(doc(db, 'siteConfig', 'peakCounselling'));
    if (currentSnap.exists()) {
      previous = currentSnap.data() as PeakCounsellingConfig;
    }
  } catch {
    // ignore
  }

  const payload: PeakCounsellingConfig = {
    ...config,
    publishedAt: serverTimestamp(),
    publishedBy: adminUid,
    previousVersion: previous ? { ...previous, previousVersion: null } : null,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }

  try {
    await setDoc(doc(db, 'siteConfig', 'peakCounselling'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  return payload;
}

/**
 * Helper to resolve an asset path whether public or local
 */
export function resolvePerkAssetUrl(imagePath: string): string {
  if (!imagePath) return '';
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) return imagePath;
  return publicAsset(imagePath.replace(/^\/?public\//, '').replace(/^\//, ''));
}
