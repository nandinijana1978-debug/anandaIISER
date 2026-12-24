import { DEFAULT_TAG_MATRIX } from './programs';
import type { PremiumDeciderContent } from './types';

/**
 * IMPORTANT: Dynamically imported ONLY inside AdminCollegeDeciderSection.tsx
 * so Section 8 premium guidance prose is NOT bundled into public student JS chunks.
 */
export const INITIAL_PREMIUM_DECIDER_CONTENT: PremiumDeciderContent = {
  version: 1,
  verified2027: false,
  unverifiedBannerText:
    '2027 IISER admission rules & exact round dates are not yet confirmed. Counselling steps shown are prior-cycle reference only — check iiseradmission.in before taking action.',
  tagMatrix: DEFAULT_TAG_MATRIX,
  programCards: {
    1: {
      id: 1,
      whatItOffers:
        '5-year BS-MS Dual Degree with broad early-year foundational flexibility before focusing on a major and a full fifth-year research thesis.',
      researchAreas: [
        'Biological Sciences & Neurobiology',
        'Chemical Sciences & Catalysis',
        'Physics & Quantum / Condensed Matter',
        'Mathematics',
        'Earth & Climate Science + Computing Minor',
      ],
      goodFor:
        'Students wanting a mature research peer cohort, urban Pune connectivity, and flexibility to explore across pure sciences before choosing a major.',
      checkBeforeChoosing:
        'In a recent graduating cohort of 167 students, those entering campus placements saw a median package around Rs 11.95 LPA (12 students placed; most others pursue PhD/higher studies). Confirm latest curriculum details on iiserpune.ac.in.',
      campusTip: 'Strong urban research neighbourhood (NCL, IUCAA, TIFR-NCRA nearby).',
    },
    2: {
      id: 2,
      whatItOffers:
        '5-year BS-MS Dual Degree at a major legacy campus north of Kolkata, offering strong depth across pure sciences and Earth sciences.',
      researchAreas: [
        'Biological Sciences',
        'Chemical Sciences',
        'Physical Sciences & Space/Astrophysics',
        'Mathematics & Statistics',
        'Earth Sciences',
      ],
      goodFor:
        'Students drawn to deep theoretical or experimental science, Earth sciences, or eastern India accessibility.',
      checkBeforeChoosing:
        'Located in Mohanpur (Nadia district, ~1–1.5 hrs from Kolkata city). Check current major allocation rules on iiserkol.ac.in.',
      campusTip: 'Check hostel & Mohanpur campus commute details if travelling frequently.',
    },
    3: {
      id: 3,
      whatItOffers:
        '5-year BS-MS in Computational & Data Sciences (CDS), a Maths-mandatory interdisciplinary track blending scientific computing, AI/ML, and mathematical modelling.',
      researchAreas: [
        'Scientific Computing & Simulation',
        'Statistical & Machine Learning',
        'Computational Physics / Chemistry / Biology',
        'Applied Mathematics & Data Modelling',
      ],
      goodFor:
        'Students with Class 12 Maths who want computing and data science inside a full 5-year research-driven BS-MS degree.',
      checkBeforeChoosing:
        'Mandatory Class 12 Mathematics. Distinct from the general Kolkata BS-MS programme choice during counselling.',
      campusTip: 'Keep CDS separate from general Kolkata BS-MS in your preference list.',
    },
    4: {
      id: 4,
      whatItOffers:
        '5-year BS-MS Dual Degree with balanced pure sciences and recently introduced specialized majors in Geology and Environmental Sciences.',
      researchAreas: [
        'Biological Sciences',
        'Chemical Sciences',
        'Physical Sciences',
        'Mathematical Sciences',
        'Earth & Environmental Sciences (incl. Geology & Environmental majors)',
      ],
      goodFor:
        'Students looking for a settled northern campus near Chandigarh with strong pure science depth plus expanding Earth & Environmental options.',
      checkBeforeChoosing:
        'Verify the latest 2027 official brochure for exact rules on the newer Geology and Environmental Sciences major tracks.',
      campusTip: 'Distinct winter & hot summer seasons in Punjab/Chandigarh region.',
    },
    5: {
      id: 5,
      whatItOffers:
        '5-year BS-MS Dual Degree on a large central campus with exposure to both pure sciences and adjacent engineering/economics ecosystems.',
      researchAreas: [
        'Biological Sciences',
        'Chemistry',
        'Physics',
        'Mathematics',
        'Earth & Environmental Sciences',
      ],
      goodFor:
        'Students wanting a settled central-India campus with multidisciplinary electives across science, engineering, and economics.',
      checkBeforeChoosing:
        'Verify whether you prefer Bhopal BS-MS (5-year pure science) versus Bhopal B.Tech or BS Economics (4-year tracks).',
      campusTip: 'Large self-contained residential campus on the outskirts of Bhopal.',
    },
    6: {
      id: 6,
      whatItOffers:
        '5-year BS-MS Dual Degree on a scenic Western Ghats campus with core sciences plus integrated i²-Sciences thematic pathways.',
      researchAreas: [
        'Biology & Ecological Sciences',
        'Chemistry',
        'Physics',
        'Mathematics',
        'Data & Interdisciplinary i² tracks',
      ],
      goodFor:
        'Students comfortable in a serene, green campus environment who value interdisciplinary i² options alongside pure sciences.',
      checkBeforeChoosing:
        'Located at Vithura (~45 km from Thiruvananthapuram city) with warm, humid monsoon weather. Check iisertvm.ac.in for i² track structures.',
      campusTip: 'Hill-foot green campus; expect tropical coastal-humid monsoons.',
    },
    7: {
      id: 7,
      whatItOffers:
        '5-year BS-MS Dual Degree at a growing southern campus focused on core research foundations and newer campus facilities.',
      researchAreas: [
        'Biology',
        'Chemistry',
        'Physics',
        'Mathematics',
        'Earth & Climate electives',
      ],
      goodFor:
        'Students preferring South India, close faculty interaction on a growing campus, and traditional 5-year pure science training.',
      checkBeforeChoosing:
        'Confirm permanent campus facilities and latest major availability on iisertirupati.ac.in.',
      campusTip: 'Distinct from IISER Tirupati BS Econ & Stat Sci (which requires Maths).',
    },
    8: {
      id: 8,
      whatItOffers:
        '5-year BS-MS Dual Degree on Odisha’s coastal permanent campus with foundational science training and growing research labs.',
      researchAreas: [
        'Biological Sciences',
        'Chemical Sciences',
        'Physical Sciences',
        'Mathematical Sciences',
        'Marine & Coastal electives',
      ],
      goodFor:
        'Students seeking an eastern coastal campus who prioritise getting into the 5-year BS-MS IISER ecosystem.',
      checkBeforeChoosing:
        'Check latest permanent campus infrastructure updates on iiserbpr.ac.in before locking.',
      campusTip: 'Note: All IISER seats are strictly national; there is no home-state quota.',
    },
    9: {
      id: 9,
      whatItOffers:
        '4-year B.Tech in Electrical Engineering & Computer Science (EECS) combining core electronics, computing systems, and hardware/AI.',
      researchAreas: [
        'Signal Processing & Communications',
        'VLSI & Embedded Systems',
        'Computer Systems & Machine Learning',
      ],
      goodFor:
        'Students with Class 12 Maths aiming for a 4-year engineering/tech degree and industry or MS/PhD pathways.',
      checkBeforeChoosing:
        'Requires Class 12 Maths. Check fee structure and 4-year B.Tech exit/placement guidelines on iiserb.ac.in.',
      campusTip: 'Maths mandatory; focuses on engineering rather than 5-year pure science.',
    },
    10: {
      id: 10,
      whatItOffers:
        '4-year B.Tech in Data Science & Engineering (DSE) focused on algorithms, ML, data pipelines, and quantitative modelling.',
      researchAreas: [
        'Machine Learning & AI',
        'Big Data & Statistical Systems',
        'Applied Computing & Optimization',
      ],
      goodFor:
        'Students with Class 12 Maths targeting software, data science, ML roles, or computational research after 4 years.',
      checkBeforeChoosing:
        'Requires Class 12 Maths. Compare curriculum overlap with Kolkata CDS (5-year BS-MS) vs Bhopal DSE (4-year B.Tech).',
      campusTip: '4-year B.Tech structure oriented toward computing & data careers.',
    },
    11: {
      id: 11,
      whatItOffers:
        '4-year B.Tech in Chemical Engineering covering process design, materials, reaction engineering, and sustainable chemical systems.',
      researchAreas: [
        'Process & Reaction Engineering',
        'Materials & Polymer Engineering',
        'Energy & Environmental Process Systems',
      ],
      goodFor:
        'Students with Class 12 Maths who like Chemistry/Physics applications in industrial or energy engineering.',
      checkBeforeChoosing:
        'Requires Class 12 Maths. Different from BS-MS Chemistry — focused on engineering design and process scale-up.',
      campusTip: 'Great fit if you enjoy Chemistry + Physics applied to engineering.',
    },
    12: {
      id: 12,
      whatItOffers:
        '4-year BS in Economic Sciences emphasizing quantitative economics, econometrics, finance, and policy modelling.',
      researchAreas: [
        'Microeconomics & Macroeconomics',
        'Econometrics & Quantitative Finance',
        'Development & Public Policy Analytics',
      ],
      goodFor:
        'Students with Class 12 Maths aiming for economics research, analytics, policy, finance, or MBA/MS routes.',
      checkBeforeChoosing:
        'Requires Class 12 Maths. Verify optional 5th-year MS extension rules if interested in a dual degree.',
      campusTip: '4-year BS track; strong mathematical economics focus.',
    },
    13: {
      id: 13,
      whatItOffers:
        '4-year BS in Economic & Statistical Sciences combining economic theory with modern statistical inference and data analysis.',
      researchAreas: [
        'Statistical Theory & Inference',
        'Economic Modelling & Econometrics',
        'Quantitative Finance & Risk Analytics',
      ],
      goodFor:
        'Students with Class 12 Maths who want heavy statistics alongside economics in South India.',
      checkBeforeChoosing:
        'Requires Class 12 Maths. Review exact syllabus & 4-year BS exit/extension rules on iisertirupati.ac.in.',
      campusTip: 'Pairs strong statistics foundation with economic sciences.',
    },
  },
  counselling: {
    floatGuide:
      'Choose FLOAT when you receive a seat at preference #N, accept it provisionally by paying the Seat Acceptance Fee (SAF), and want to remain eligible for preferences #1 to #(N-1) in later rounds. Your #N seat stays safe while you wait for an upgrade.',
    freezeGuide:
      'Choose FREEZE when you are completely happy with the allotted preference #N and want to lock that exact IISER programme permanently. Choosing Freeze stops all future upward upgrades in subsequent rounds.',
    rejectGuide:
      'If you decline/reject an offered seat without paying SAF or opting for Float/Freeze before the deadline, you exit the seat allotment process for that offer and risk losing further rounds. Check exact 2027 portal buttons before deciding.',
    withdrawGuide:
      'Use WITHDRAW only if you paid SAF earlier and later decide to leave IISER counselling completely (for example, after joining another institute). Check refund deduction rules and withdrawal cutoff dates on the official portal.',
    seatAcceptanceFeeNote:
      'Seat Acceptance Fee (SAF) must be paid online before the round deadline after your first allotment (typically lower for SC/ST/PwD than General/OBC-NCL/EWS — verify exact 2027 amounts on iiseradmission.in).',
    documentChecklist: [
      'IAT 2027 Admit Card & Score / Rank Card',
      'Class 10 & Class 12 Marksheets and Passing Certificates (confirm Maths if choosing Maths-only tracks)',
      'Valid Government Photo ID (Aadhaar / Passport / Voter ID)',
      'Recent Passport-Size Photographs',
      'Category Certificate (EWS / OBC-NCL / SC / ST) in central government format & valid issue date if applicable',
      'PwD / Kashmiri Migrant certificate if applying under those categories',
      'Transfer / Migration Certificate & Medical Fitness Form (required during physical reporting)',
    ],
    deadlines: [
      { label: 'Preference Form Locking', dateText: 'Check iiseradmission.in (TBD for 2027)' },
      { label: 'Round 1 Seat Allotment & SAF', dateText: 'Usually ~4–5 days window after declaration' },
      { label: 'Last Date to Freeze / Withdraw', dateText: 'Announced round-wise on official portal' },
    ],
    roundTips: [
      'Order your preferences strictly by genuine choice (#1 best desired down to #13), never by fear of missing a higher cutoff.',
      'Even if your marks make a top option look Borderline or Unlikely, keeping it above a lower-wanted seat protects your upgrade chance via Float.',
      'Verify every rule, fee figure, and round closing timestamp directly at iiseradmission.in before clicking Freeze or Withdraw.',
    ],
  },
};
