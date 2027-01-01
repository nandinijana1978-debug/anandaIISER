/**
 * Single editable, evergreen content source for the
 * "Alternate Career Paths: Backup Guidance" live preview and A4 PDF.
 *
 * Evergreen rules strictly enforced:
 * - No years, dates, months, deadlines, round numbers, or exam sessions
 *   (only the automatic "Generated on <date>" line is computed at runtime).
 * - No fees, prices, cutoffs, ranks, percentiles, seat counts, institute counts,
 *   numeric durations, scholarship names/amounts, or placement/salary numbers.
 * - No changeable eligibility, age, attempt, passing-year, or exam-pattern rules.
 * - No word "verified" anywhere in user-facing text.
 */

export type AltPathStage = 'before_exams' | 'after_results' | 'during_counselling';
export type AltPathInterest = 'research_science' | 'engineering_tech' | 'not_sure';

export interface AltPathSelections {
  stage: AltPathStage | null;
  interest: AltPathInterest | null;
}

export interface AltPathCard {
  id: string;
  number: string;
  title: string;
  /** Matches used purely to place a calm focus tag when the student selects an interest. */
  interests: Array<Exclude<AltPathInterest, 'not_sure'>>;
  whatItIs: string;
  whoItSuits: string;
  thingsToCheck: string;
  pros: string;
  cons: string;
  closingNote: string;
}

export interface AltPathNoticeBox {
  label: 'Important' | 'Note';
  text: string;
}

export interface AltPathStageBlock {
  id: AltPathStage;
  heading: string;
  body: string;
}

export interface AltPathOfficialLink {
  label: string;
  url: string;
}

export interface AltPathGuidanceModel {
  brandTopRight: string;
  brandSubLabel: string;
  brandWordmarkMain: string;
  brandWordmarkSuffix: string;
  brandFullName: string;
  title: string;
  subtitle: string;
  filename: string;
  generatedDateLabel: string;
  selectionSummaryLines: { label: string; value: string }[];
  topNotice: AltPathNoticeBox;
  section1: {
    heading: string;
    paragraphs: string[];
    nameChangeNote: string;
  };
  section2: {
    heading: string;
    intro?: string;
    blocks: AltPathStageBlock[];
  };
  section3: {
    heading: string;
    intro: string;
    paths: AltPathCard[];
    verifyLine: string;
  };
  section4: {
    heading: string;
    bullets: string[];
    changeNote: string;
    verifyLine: string;
  };
  section5: {
    heading: string;
    bullets: string[];
    portalAdvice: string;
    verifyLine: string;
  };
  section6: {
    heading: string;
    compareSentence: string;
    criteriaRows: string[];
    columns: string[];
    verifyLine: string;
  };
  section7: {
    heading: string;
    notices: AltPathNoticeBox[];
  };
  section8: {
    heading: string;
    linksIntro: string;
    officialLinks: AltPathOfficialLink[];
    otherPortalsGuidance: string;
    doubleCheckSteps: string[];
  };
  disclaimer: {
    heading: string;
    paragraphs: string[];
    privacyLine: string;
  };
}

export const ALT_PATH_META = {
  brandTopRight: 'Anand IISER',
  brandSubLabel: 'BACKUP GUIDANCE',
  brandWordmarkMain: 'NSICGP Doc',
  brandWordmarkSuffix: 'GUIDE',
  brandFullName: 'NETAJI SUBHAS IISER COUNSELLING GUIDE PREMIUM',
  title: 'Alternate Career Paths: Backup Guidance',
  subtitle: 'A supportive guide for students who want more than one plan',
  filename: 'Alternate-Paths-Guidance.pdf',
} as const;

export const ALT_STAGE_OPTIONS: { value: AltPathStage; label: string }[] = [
  { value: 'before_exams', label: 'Before my entrance exams' },
  { value: 'after_results', label: 'After my results' },
  { value: 'during_counselling', label: 'During counselling' },
];

export const ALT_INTEREST_OPTIONS: { value: AltPathInterest; label: string }[] = [
  { value: 'research_science', label: 'Research and science' },
  { value: 'engineering_tech', label: 'Engineering and technology' },
  { value: 'not_sure', label: 'Not sure yet' },
];

export const ALT_EMPTY_SELECTIONS: AltPathSelections = {
  stage: null,
  interest: null,
};

const ALL_STAGE_BLOCKS: AltPathStageBlock[] = [
  {
    id: 'before_exams',
    heading: 'Before my entrance exams',
    body: 'Keep preparing for your main target, and also note which other entrance exams and counselling systems exist so you are not surprised later. Find the official website of each and read the current information brochure. Dates, fees and eligibility rules change every year, so check the official websites shown below.',
  },
  {
    id: 'after_results',
    heading: 'After my results',
    body: 'List your realistic options by each exam you have taken. Do not assume any one path is closed based on a single outcome. Check official cutoff and counselling information for your category and home state on the respective portals, and keep your documents ready.',
  },
  {
    id: 'during_counselling',
    heading: 'During counselling',
    body: 'Fill your choices carefully and keep a thoughtful backup list alongside your top choices. Follow only the official portal, keep copies of every confirmation and receipt, and read the current rules for reporting and fee payment directly on the official site.',
  },
];

const ALL_MAIN_PATHS: AltPathCard[] = [
  {
    id: 'national-engineering',
    number: '1',
    title: 'Engineering through national counselling',
    interests: ['engineering_tech'],
    whatItIs:
      'Undergraduate engineering degrees offered through national entrance exams such as JEE Main and JEE Advanced, with centralised seat allocation through systems such as JoSAA and CSAB.',
    whoItSuits:
      'Students who enjoy problem-solving, building systems, computing, electronics, or core engineering branches.',
    thingsToCheck:
      'Seat allotment depends on rank, category, home-state quota, branch choice and round-wise cutoffs, and is not decided by one score alone. Dates, fees and eligibility rules change every year. Check the official brochure for the current rule.',
    pros:
      'Recognised national degrees, strong technical foundations, wide branch options and access to public technical institutes.',
    cons:
      'Competition can be intense for popular branches and institutes, and seat allocation depends on multiple counselling factors.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'state-engineering',
    number: '2',
    title: 'Engineering through state entrance exams and state counselling',
    interests: ['engineering_tech'],
    whatItIs:
      'Engineering admissions conducted through state entrance exams and state-level counselling portals for public and participating state colleges.',
    whoItSuits:
      'Students looking for strong options within their home state, regional accessibility or lower overall living expenses.',
    thingsToCheck:
      'Check domicile requirements, participating college lists, state reservation rules, counselling steps and fee structures on your state authority portal. Dates change every year. Check the official website for the current schedule.',
    pros:
      'Often includes home-state quota benefits, local options closer to family and generally affordable tuition at government colleges.',
    cons:
      'Admission timelines and procedures differ across states, and college quality can vary significantly between campuses.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'private-engineering',
    number: '3',
    title: 'Private engineering colleges and management quota',
    interests: ['engineering_tech'],
    whatItIs:
      'Engineering programmes offered by private universities and self-financed colleges through their own entrance exams, merit lists or institutional seats.',
    whoItSuits:
      'Families who have carefully assessed affordability and want broader flexibility in branch choices or campus locations.',
    thingsToCheck:
      'Always confirm accreditation and degree recognition, request the complete fee structure in writing, and read the refund and withdrawal terms carefully before paying anything. Check the official institute website for current rules.',
    pros:
      'Wide range of campuses, flexible application paths and varied specialisation options.',
    cons:
      'Tuition and living expenses are typically much higher, and teaching quality, labs and outcomes vary widely from college to college.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'bsc-hons-universities',
    number: '4',
    title: 'B.Sc (Hons) in central and state universities',
    interests: ['research_science'],
    whatItIs:
      'Undergraduate honours degrees in core sciences such as physics, chemistry, mathematics, biology and related fields through CUET UG or university-specific admission portals.',
    whoItSuits:
      'Students who genuinely want strong academic training in pure or applied science while keeping postgraduate research and teaching routes open.',
    thingsToCheck:
      'Check subject-mapping requirements, university-specific registration steps, separate counselling schedules and current merit rules. Dates, fees and eligibility rules change every year. Check the official brochure for the current rule.',
    pros:
      'Affordable public education, respected academic foundations and smooth pathways to postgraduate study through national exams.',
    cons:
      'Individual universities often run separate admission portals and schedules, and laboratory facilities vary by department.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'other-science-research',
    number: '5',
    title: 'Other science-research routes',
    interests: ['research_science'],
    whatItIs:
      'Research-oriented integrated science programmes entered through exams such as NEST (for NISER and CEBS) and other national or institute-level routes.',
    whoItSuits:
      'Students deeply curious about scientific inquiry, laboratory work, theoretical study and long-term research careers.',
    thingsToCheck:
      'Institutes other than the IISERs that accept IAT or other exam scores may require separate registration, so check each institute official page directly. Dates and eligibility rules change every year. Check the official brochure for the current rule.',
    pros:
      'Focused scientific environment, strong faculty mentorship and early exposure to research projects.',
    cons:
      'Admission processes can be separate across institutes, and options require steady tracking of individual announcements.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'integrated-and-other',
    number: '6',
    title: 'Integrated and other programmes',
    interests: ['research_science', 'engineering_tech'],
    whatItIs:
      'Alternative undergraduate and integrated degrees such as integrated science or engineering degrees, B.Stat or B.Math routes, interdisciplinary B.Sc degrees, BBA, BCA and B.Pharm.',
    whoItSuits:
      'Students whose interests blend mathematics, statistics, computing, healthcare, business or applied disciplines.',
    thingsToCheck:
      'Entrance routes, subject prerequisites and counselling processes vary widely across institutes. Check each institute official website and current information brochure before applying.',
    pros:
      'Opens doors to specialised fields outside traditional science or engineering tracks and broadens future career choices.',
    cons:
      'Requires researching individual institutional exams and confirming career pathways for each specialised degree.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'diploma-lateral',
    number: '7',
    title: 'Diploma (polytechnic) with lateral entry to B.Tech',
    interests: ['engineering_tech'],
    whatItIs:
      'A practical polytechnic engineering diploma after which eligible students can apply through lateral entry into a later year of a B.Tech degree.',
    whoItSuits:
      'Students who prefer hands-on technical learning early on and want a gradual, affordable route toward an engineering degree.',
    thingsToCheck:
      'Check the lateral-entry rules of the state and college, including recognised diploma boards, entrance requirements and seat policies. Dates and fees change every year. Check the official website for current rules.',
    pros:
      'Builds applied workshop and technical skills early and often keeps tuition modest at public polytechnics.',
    cons:
      'Can take extra time to reach a full degree compared with direct entry, and lateral-entry seats may be limited.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'open-distance',
    number: '8',
    title: 'Open and distance degrees',
    interests: ['research_science'],
    whatItIs:
      'Flexible undergraduate degrees offered in open or distance mode through recognised open universities such as IGNOU and state open universities.',
    whoItSuits:
      'Students needing a low-cost, location-flexible degree while managing personal responsibilities, work, skill building or future exam preparation.',
    thingsToCheck:
      'Check recognition and the current programme details, including practical lab requirements, study-centre availability and postgraduate acceptance rules on the official university website.',
    pros:
      'Very flexible pace, accessible across regions and generally affordable.',
    cons:
      'Requires strong self-discipline, offers limited campus life and provides less direct in-person laboratory exposure.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'repeating-a-year',
    number: '9',
    title: 'Repeating a year',
    interests: ['research_science', 'engineering_tech'],
    whatItIs:
      'Taking a structured preparation gap to attempt chosen entrance exams again while strengthening conceptual foundations.',
    whoItSuits:
      'Students who feel they have clear room to grow, strong daily discipline, supportive family backing and a realistic fallback plan alongside preparation.',
    thingsToCheck:
      'Rules about how many times you can attempt an exam, and which Class 12 passing year is allowed, are decided by the exam authority. Check the current official brochure before deciding.',
    pros:
      'Provides dedicated time to fix weak topics, build exam confidence and aim for a preferred programme.',
    cons:
      'Carries emotional pressure and uncertainty, and does not guarantee a specific outcome; always keep backup options active.',
    closingNote: 'Verify on the official website.',
  },
  {
    id: 'skills-internships-projects',
    number: '10',
    title: 'Skill courses, internships and projects while you wait',
    interests: ['research_science', 'engineering_tech'],
    whatItIs:
      'Short online courses, government skill platforms, open-source contributions, Kaggle-style data projects and beginner internships completed alongside planning or admissions.',
    whoItSuits:
      'Any student who wants to stay curious, build a practical portfolio and use waiting periods constructively.',
    thingsToCheck:
      'Clearly understand that skill courses and certificates are not a substitute for an admission or a full recognised degree. Check provider credibility and refund policies before paying for any course.',
    pros:
      'Builds real hands-on confidence, strengthens future resumes and helps you discover what subjects you truly enjoy.',
    cons:
      'Does not grant formal degree eligibility on its own and requires self-direction to finish meaningfully.',
    closingNote: 'Verify on the official website.',
  },
];

const LONG_TERM_ROUTES: string[] = [
  'B.Sc to M.Sc and PhD through national entrance exams such as JAM and JEST, keeping research careers open across leading science institutes.',
  'B.Tech to M.Tech through GATE, along with campus opportunities or direct technical roles in industry.',
  'Professional and other routes after graduation, such as B.Ed (teaching), actuarial studies, management programmes and civil services preparation.',
];

const LOW_COST_FUNDING_BULLETS: string[] = [
  'Government colleges and public universities, which generally keep tuition far more affordable than self-financed private institutes.',
  'Recognised open and distance universities for flexible, lower-expense study when budget or location is tight.',
  'Scholarships offered by central governments, state governments and individual institutes for eligible students.',
  'Fee waivers and concessions available for eligible categories as published by each institution.',
  'Education loans from recognised banks and financial institutions — always read interest, repayment and collateral terms carefully with family.',
];

const PLAN_CRITERIA_ROWS: string[] = [
  'Exams taken',
  'Eligibility',
  'Target courses',
  'Things to check',
  'Budget',
  'Pros',
  'Cons',
];

const IMPORTANT_NOTICES: AltPathNoticeBox[] = [
  {
    label: 'Important',
    text: 'Never pay anyone for a "guaranteed seat" and never share your login, OTP or documents with agents.',
  },
  {
    label: 'Important',
    text: 'Paid courses and bootcamps are not admissions: be careful with job-guarantee claims, read the refund terms and check who is actually running the programme.',
  },
  {
    label: 'Important',
    text: 'Admission portals are official only if the address ends in .gov.in, .nic.in or .ac.in. Be careful with look-alike websites.',
  },
  {
    label: 'Note',
    text: 'Dates, fees, eligibility and cutoffs change every year. Always read the current official brochure.',
  },
  {
    label: 'Note',
    text: 'Keep your documents ready and organised (refer to the website Document Checklist if available) so you are prepared when counselling windows open.',
  },
  {
    label: 'Note',
    text: 'Reservation and quota rules apply in many admissions. Check the rules for your category and home state.',
  },
  {
    label: 'Note',
    text: 'Take care of your wellbeing: a rank is not your worth; talk to a parent, teacher or mentor when you feel stuck.',
  },
];

const OFFICIAL_LINKS: AltPathOfficialLink[] = [
  { label: 'IISER Admissions', url: 'https://www.iiseradmission.in/' },
  { label: 'JoSAA Counselling', url: 'https://josaa.nic.in/' },
  { label: 'CSAB Counselling', url: 'https://csab.nic.in/' },
  { label: 'CUET (UG) Portal', url: 'https://cuet.nta.nic.in/' },
  { label: 'JEE (Main) Portal', url: 'https://jeemain.nta.nic.in/' },
  { label: 'National Testing Agency (NTA)', url: 'https://nta.ac.in/' },
];

const DOUBLE_CHECK_STEPS: string[] = [
  'Open the official website.',
  'Open the latest information brochure.',
  'Read eligibility, dates, fees and process yourself.',
  'Compare with this guide.',
  'If anything is different, follow the official source.',
];

function formatGeneratedDate(date: Date): string {
  try {
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function getAltStageLabel(stage: AltPathStage | null): string {
  if (!stage) return 'All stages (general overview)';
  return ALT_STAGE_OPTIONS.find((o) => o.value === stage)?.label ?? 'All stages';
}

export function getAltInterestLabel(interest: AltPathInterest | null): string {
  if (!interest) return 'Not specified (showing all paths equally)';
  return ALT_INTEREST_OPTIONS.find((o) => o.value === interest)?.label ?? 'Not specified';
}

export function buildAltPathsModel(
  selections: AltPathSelections,
  generatedAt: Date = new Date()
): AltPathGuidanceModel {
  const generatedDateLabel = formatGeneratedDate(generatedAt);

  const selectionSummaryLines: { label: string; value: string }[] = [
    { label: 'Where you are now', value: getAltStageLabel(selections.stage) },
    { label: 'Main interest', value: getAltInterestLabel(selections.interest) },
  ];

  const activeBlocks = selections.stage
    ? ALL_STAGE_BLOCKS.filter((b) => b.id === selections.stage)
    : ALL_STAGE_BLOCKS;

  return {
    brandTopRight: ALT_PATH_META.brandTopRight,
    brandSubLabel: ALT_PATH_META.brandSubLabel,
    brandWordmarkMain: ALT_PATH_META.brandWordmarkMain,
    brandWordmarkSuffix: ALT_PATH_META.brandWordmarkSuffix,
    brandFullName: ALT_PATH_META.brandFullName,
    title: ALT_PATH_META.title,
    subtitle: ALT_PATH_META.subtitle,
    filename: ALT_PATH_META.filename,
    generatedDateLabel,
    selectionSummaryLines,
    topNotice: {
      label: 'Important',
      text: 'This is independent guidance only. The final decision, and the responsibility for it, rests with the student and family. Nothing here is an admission guarantee or a seat prediction.',
    },
    section1: {
      heading: 'How to use this guide',
      paragraphs: [
        'Think in terms of Plan A, Plan B and Plan C so you always move forward with calm choices instead of relying on a single outcome.',
        'A low score in one exam is not the end of your options. Many meaningful science, engineering and interdisciplinary paths remain open through different portals and routes.',
        'Compare every option honestly on your interest, family budget, preferred location and personal situation, and check all rules directly on official websites.',
      ],
      nameChangeNote:
        'Exam and counselling names can change over time. If a name has changed, find the current official website and follow that.',
    },
    section2: {
      heading: 'Where you are now',
      intro: selections.stage
        ? undefined
        : 'Read the short guidance below that best matches your current stage:',
      blocks: activeBlocks,
    },
    section3: {
      heading: 'Main paths to consider',
      intro:
        'Explore each pathway calmly below. No single path suits everyone — use this overview to shortlist options to check on official portals.',
      paths: ALL_MAIN_PATHS,
      verifyLine: 'Verify on the official website before you act.',
    },
    section4: {
      heading: 'Long-term routes',
      bullets: LONG_TERM_ROUTES,
      changeNote:
        'Entrance exam names and rules change, so check official sources when you reach that stage.',
      verifyLine: 'Verify on the official website before you act.',
    },
    section5: {
      heading: 'Low-cost and funding options',
      bullets: LOW_COST_FUNDING_BULLETS,
      portalAdvice:
        'Use the official national scholarship portal and your state portal to see what you qualify for, and be careful of anyone asking you to pay to get a scholarship.',
      verifyLine: 'Verify on the official website before you act.',
    },
    section6: {
      heading: 'Make your own Plan A / B / C',
      compareSentence:
        'Compare options side by side on how well each matches your interest, budget, location and official eligibility before making a final decision.',
      criteriaRows: PLAN_CRITERIA_ROWS,
      columns: ['Plan A', 'Plan B', 'Plan C'],
      verifyLine: 'Verify on the official website before you act.',
    },
    section7: {
      heading: 'Important notices',
      notices: IMPORTANT_NOTICES,
    },
    section8: {
      heading: 'Official Links and How to Verify',
      linksIntro:
        'Use only stable official home pages to check current notices, dates, fees and eligibility rules:',
      officialLinks: OFFICIAL_LINKS,
      otherPortalsGuidance:
        'For any other exam, institute or portal (such as NEST, state entrance exams, IGNOU, scholarship portals, NPTEL and similar), search the exam or institute name, open the result whose address ends in .gov.in, .nic.in, .ac.in or .edu.in, and check the Notices or Information Brochure section.',
      doubleCheckSteps: DOUBLE_CHECK_STEPS,
    },
    disclaimer: {
      heading: 'Disclaimer',
      paragraphs: [
        'This is an independent student-guidance resource prepared by NSICGP / Anand IISER. It is NOT an official document of IISERs, JoSAA, NTA or any institute or government body, and it is not affiliated with or endorsed by any of them.',
        'This guide offers general guidance only. It does not predict or guarantee any admission, rank or seat. Exams, rules, dates, fees, eligibility and processes change without notice.',
        'The student and family are solely responsible for their decisions and must check everything directly on the official websites. No responsibility or liability is accepted for missed deadlines, rejected applications, lost seats, financial loss or any decision made using this guide.',
        'This is not legal, financial, career or professional advice. The official notice always overrides this guide.',
      ],
      privacyLine: 'Your selections are not stored on our servers.',
    },
  };
}
