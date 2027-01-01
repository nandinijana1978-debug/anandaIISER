/**
 * Single editable source of truth for the DOX – IISER Counselling Document Checklist.
 * Styled after "NSICGP Doc GUIDE1" (two-tone headings, numbered/bullet lists without
 * checkboxes, yellow highlight NB callouts, and structured IMPORTANT/NOTE notice boxes),
 * plus web-verified step-by-step physical verification guidance.
 * Update DOX_META values each admission cycle without rewriting the UI or PDF engine.
 */

export type DoxCategory = 'General' | 'OBC-NCL' | 'EWS' | 'SC' | 'ST';
export type DoxStatus = 'Fresher' | 'Dropper';
export type DoxDropperYears = '1 year' | '2 years' | '3 or more years';

export interface DoxSelections {
  category: DoxCategory | null;
  hasPwd: boolean;
  isKashmiriMigrant: boolean;
  status: DoxStatus | null;
  dropperYears: DoxDropperYears | null;
}

export interface DoxChecklistItem {
  id: string;
  text: string;
  subtext?: string;
}

export interface DoxNoticeBox {
  label: 'IMPORTANT' | 'NOTE' | 'NB';
  text: string;
  /** 'yellow' matches the NSICGP Doc GUIDE1 highlighted callout style; 'standard' keeps the framed website notice box. */
  tone?: 'yellow' | 'standard';
}

export interface DoxHeadingSegment {
  text: string;
  accent?: 'default' | 'green' | 'red';
}

export interface DoxVerificationStep {
  stepNumber: string;
  title: string;
  note?: string;
  items: string[];
}

export interface DoxSectionModel {
  id: string;
  number: string;
  heading: string;
  headingSegments: DoxHeadingSegment[];
  intro?: string;
  listStyle?: 'numbered' | 'bullet';
  items?: DoxChecklistItem[];
  verificationSteps?: DoxVerificationStep[];
  formatGuidance?: {
    summary: string;
    sizeNote: string;
    suggestedFilenames: string[];
    filenameNote: string;
  };
  notices?: DoxNoticeBox[];
  plainParagraphs?: string[];
  highlightedAdvice?: DoxNoticeBox;
  smallTextNote?: string;
  officialLinks?: {
    label: string;
    url: string;
    guidance: string;
  }[];
  doubleCheckSteps?: string[];
  overrideLine?: string;
}

export interface DoxChecklistModel {
  title: string;
  subtitle: string;
  brandTopRight: string;
  brandSubLabel: string;
  brandWordmarkMain: string;
  brandWordmarkSuffix: string;
  brandFullName: string;
  includeVerifiedStamp: boolean;
  cycleLabel: string;
  versionLabel: string;
  lastCheckedDate: string;
  generatedDateLabel: string;
  filename: string;
  selectionSummaryLines: { label: string; value: string }[];
  sections: DoxSectionModel[];
  closingCheerLine: string;
  disclaimer: {
    heading: string;
    paragraphs: string[];
    privacyLine: string;
  };
}

/**
 * Editable annual metadata — change these values once per admission cycle.
 */
export const DOX_META = {
  cycleLabel: 'IAT 2027 cycle',
  cycleYear: '2027',
  versionLabel: 'Checklist v2',
  lastCheckedDate: '1 January 2027',
  brandTopRight: 'Anand IISER',
  brandSubLabel: 'DOCUMENT CHECKLIST',
  brandWordmarkMain: 'NSICGP Doc',
  brandWordmarkSuffix: 'GUIDE1',
  brandFullName: 'NETAJI SUBHAS IISER COUNSELLING GUIDE PREMIUM 2027',
  title: 'IISER Counselling Document Checklist',
  subtitle: '(Before Registration Window & Campus Physical Verification)',
  closingCheerLine: 'BEST of LUCK & WORK !!!',
  officialPortalUrl: 'https://www.iiseradmission.in/',
} as const;

export const DOX_CATEGORY_OPTIONS: { value: DoxCategory; label: string }[] = [
  { value: 'General', label: 'General' },
  { value: 'OBC-NCL', label: 'OBC-NCL' },
  { value: 'EWS', label: 'EWS' },
  { value: 'SC', label: 'SC' },
  { value: 'ST', label: 'ST' },
];

export const DOX_STATUS_OPTIONS: { value: DoxStatus; label: string; helper: string }[] = [
  {
    value: 'Fresher',
    label: 'Fresher',
    helper: 'Appearing or just passed Class 12 this admission cycle',
  },
  {
    value: 'Dropper',
    label: 'Dropper',
    helper: 'Passed Class 12 in an earlier year',
  },
];

export const DOX_DROPPER_YEAR_OPTIONS: { value: DoxDropperYears; label: string }[] = [
  { value: '1 year', label: '1 year' },
  { value: '2 years', label: '2 years' },
  { value: '3 or more years', label: '3 or more years' },
];

export const DOX_EMPTY_SELECTIONS: DoxSelections = {
  category: null,
  hasPwd: false,
  isKashmiriMigrant: false,
  status: null,
  dropperYears: null,
};

export function areDoxSelectionsComplete(selections: DoxSelections): boolean {
  if (!selections.category || !selections.status) return false;
  if (selections.status === 'Dropper' && !selections.dropperYears) return false;
  return true;
}

const SECTION_1_REGISTRATION_ITEMS: DoxChecklistItem[] = [
  {
    id: 'reg-photo',
    text: 'Recent passport-size photograph (JPEG/JPG, scanned).',
  },
  {
    id: 'reg-signature',
    text: 'Signature on white paper (JPEG/JPG, scanned).',
  },
  {
    id: 'reg-10-marksheet',
    text: 'Class 10 marksheet (original + scanned PDF).',
  },
  {
    id: 'reg-12-marksheet',
    text: 'Class 12 marksheet (original + scanned PDF; provisional only if officially permitted).',
  },
  {
    id: 'reg-passing-certs',
    text: 'Passing certificates for Class 10 and Class 12 (if separate).',
  },
  {
    id: 'reg-iat-admit',
    text: 'IAT Admit Card.',
  },
  {
    id: 'reg-birth-cert',
    text: 'Birth certificate (Generally NOT Necessary).',
    subtext:
      'Class 10 usually serves as date-of-birth proof, but a specific campus may ask for it later.',
  },
  {
    id: 'reg-iat-score',
    text: 'IAT Score Card / Rank Card (once available).',
  },
  {
    id: 'reg-12-admit',
    text: 'Class 12 Admit Card (keep scanned copy).',
  },
  {
    id: 'reg-govt-id',
    text: 'Government photo ID (Aadhaar preferred, or Passport / Voter ID / Driving Licence).',
  },
];

const SUGGESTED_FILENAMES: string[] = [
  'Photo.jpg',
  'Signature.jpg',
  'Class10.pdf',
  'Class12.pdf',
  'Aadhaar.pdf',
  'SC.pdf',
  'ST.pdf',
  'OBC.pdf',
  'EWS.pdf',
  'PWD.pdf',
  'IATScorecard.pdf',
  'IATAdmitCard.pdf',
];

const SECTION_6_NOT_REQUIRED_ITEMS: DoxChecklistItem[] = [
  { id: 'gtk-offer', text: 'Offer Letter' },
  { id: 'gtk-admission-form', text: 'Admission Form' },
  { id: 'gtk-saf-receipt', text: 'Seat Acceptance Fee (SAF) receipt' },
  { id: 'gtk-institute-fee', text: 'Institute fee receipt' },
  { id: 'gtk-medical', text: 'Medical Fitness Certificate' },
  { id: 'gtk-anti-ragging', text: 'Anti-Ragging Affidavits' },
  { id: 'gtk-parent-undertaking', text: 'Parent Undertaking' },
  { id: 'gtk-gap-cert', text: 'Gap Certificate / Affidavit (if applicable)' },
  {
    id: 'gtk-sbi-passbook',
    text: 'SBI Passbook copy (only if later required by the allotted IISER)',
  },
  { id: 'gtk-hostel-undertaking', text: 'Hostel undertakings' },
  { id: 'gtk-character', text: 'Character Certificate (if later required)' },
  { id: 'gtk-apaar', text: 'APAAR ID (if later required)' },
  { id: 'gtk-campus-forms', text: 'Campus-specific forms' },
];

const SECTION_7_IMPORTANT_NOTICES: DoxNoticeBox[] = [
  {
    label: 'NOTE',
    tone: 'standard',
    text: 'Counselling registration usually does not require you to upload documents at the registration step, but you must still keep everything ready for later stages and verification.',
  },
  {
    label: 'IMPORTANT',
    tone: 'standard',
    text: 'Category certificates must be in the prescribed Government of India format and valid for the current financial year.',
  },
  {
    label: 'IMPORTANT',
    tone: 'standard',
    text: 'Check that the name, date of birth and category are the same on all documents and your application.',
  },
  {
    label: 'NOTE',
    tone: 'standard',
    text: 'Scan clearly, with all four corners visible and no shadows. Keep the original safe and do not laminate certificates.',
  },
  {
    label: 'IMPORTANT',
    tone: 'standard',
    text: 'Keep digital copies in one folder and a backup (pen drive or cloud), but never share your Aadhaar or other IDs publicly or with anyone claiming to "arrange your seat".',
  },
  {
    label: 'IMPORTANT',
    tone: 'standard',
    text: 'Beware of fake websites and agents. Use only the official website.',
  },
  {
    label: 'NOTE',
    tone: 'standard',
    text: 'Deadlines are strict. Read the official schedule and start preparing documents early.',
  },
];

const SECTION_8_DOUBLE_CHECK_STEPS: string[] = [
  'Open the official website (https://www.iiseradmission.in/).',
  'Open the latest IAT Information Brochure.',
  'Open the counselling / notice section.',
  'Compare the list here with the official list.',
  'If anything is different, follow the official list.',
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

export function buildDoxChecklistFilename(selections: DoxSelections): string {
  const safeCat = (selections.category ?? 'General').replace(/[^A-Za-z0-9-]/g, '');
  const safeStatus = selections.status ?? 'Fresher';
  return `IISER-Document-Checklist-${safeCat}-${safeStatus}.pdf`;
}

export function buildDoxChecklistModel(
  selections: DoxSelections,
  generatedAt: Date = new Date()
): DoxChecklistModel {
  const category = selections.category ?? 'General';
  const status = selections.status ?? 'Fresher';
  const generatedDateLabel = formatGeneratedDate(generatedAt);

  // Header selection summary
  const selectionSummaryLines: { label: string; value: string }[] = [
    { label: 'Category', value: category },
  ];
  const extras: string[] = [];
  if (selections.hasPwd) extras.push('PwD certificate');
  if (selections.isKashmiriMigrant) extras.push('Kashmiri Migrant (KM)');
  if (extras.length > 0) {
    selectionSummaryLines.push({ label: 'Additional', value: extras.join(', ') });
  }
  selectionSummaryLines.push({ label: 'Status', value: status });
  if (status === 'Dropper' && selections.dropperYears) {
    selectionSummaryLines.push({ label: 'Gap years', value: selections.dropperYears });
  }

  // Section 2: Your Category Documents (strictly matching selections only)
  const categoryItems: DoxChecklistItem[] = [];
  const categoryNotices: DoxNoticeBox[] = [];
  const categoryParagraphs: string[] = [];

  if (category === 'General') {
    categoryParagraphs.push('No category certificate is needed.');
  } else if (category === 'OBC-NCL') {
    categoryItems.push({
      id: 'cat-obc-ncl',
      text: 'OBC-NCL certificate in the Government of India format.',
    });
    categoryNotices.push({
      label: 'NB',
      tone: 'yellow',
      text: `OBC-NCL certificates must be in Government of India format and valid for the current admission year. Expired, issued earlier than the date stated in the official ${DOX_META.cycleYear} brochure, or state-only formats may not be accepted.`,
    });
    categoryNotices.push({
      label: 'NOTE',
      tone: 'standard',
      text: 'The official brochure explains a declaration form for candidates who cannot produce the certificate in time. Read the official rule carefully before relying on a declaration form.',
    });
  } else if (category === 'EWS') {
    categoryItems.push({
      id: 'cat-ews',
      text: 'GEN-EWS (Income and Asset) certificate in the Government of India format, valid for the current financial year.',
    });
    categoryNotices.push({
      label: 'NB',
      tone: 'yellow',
      text: `EWS certificates must be in Government of India format and valid for the current admission year. Expired, issued earlier than the date stated in the official ${DOX_META.cycleYear} brochure, or state-only formats may not be accepted.`,
    });
    categoryNotices.push({
      label: 'NOTE',
      tone: 'standard',
      text: 'The official brochure explains a declaration form for candidates who cannot produce the certificate in time. Read the official rule carefully before relying on a declaration form.',
    });
  } else if (category === 'SC' || category === 'ST') {
    categoryItems.push({
      id: `cat-${category.toLowerCase()}`,
      text: `${category} certificate issued by a competent authority in the prescribed format.`,
      subtext: 'Keep the original and 2–3 self-attested copies.',
    });
  }

  if (selections.hasPwd) {
    categoryItems.push({
      id: 'cat-pwd',
      text: 'PwD / disability certificate in the prescribed format.',
      subtext:
        'Check the official brochure for the prescribed PwD forms and the conditions that apply to your type of disability.',
    });
  }

  if (selections.isKashmiriMigrant) {
    categoryItems.push({
      id: 'cat-km',
      text: 'Kashmiri Migrant (KM) certificate as required by the official notice.',
    });
  }

  categoryNotices.push({
    label: 'IMPORTANT',
    tone: 'standard',
    text: 'Your category certificate must match the category you declared in your IAT application. A mismatch or expired certificate can delay or block your admission.',
  });
  categoryNotices.push({
    label: 'NOTE',
    tone: 'standard',
    text: 'Verify the certificate format, issue date and validity against the official rules for your category.',
  });

  // Section 3: Your Status: Fresher / Dropper
  const statusItems: DoxChecklistItem[] = [];
  const statusNotices: DoxNoticeBox[] = [];
  const statusParagraphs: string[] = [];

  if (status === 'Fresher') {
    statusParagraphs.push(
      'Keep your Class 12 marksheet or the best available document ready. If your final Class 12 marksheet is not out yet, read the official notice on whether a provisional marksheet is accepted. Do not assume.'
    );
  } else {
    statusItems.push(
      {
        id: 'drop-improvement',
        text: 'Class 12 Improvement Marksheet / Certificate (if you improved your marks).',
      },
      {
        id: 'drop-tc',
        text: 'Transfer Certificate (TC).',
      },
      {
        id: 'drop-migration',
        text: 'Migration Certificate (if applicable).',
      },
      {
        id: 'drop-gap',
        text: 'Gap Certificate / Affidavit (if applicable).',
        subtext:
          'Not required during initial counselling registration. Some campuses may ask for it later at the time of physical verification. Keep a draft ready and check the notice of the IISER you are allotted.',
      },
      {
        id: 'drop-all-marksheets',
        text: 'Mark sheets of every year you appeared (Class 12 attempts), plus proof of the year of passing.',
      }
    );

    statusNotices.push({
      label: 'IMPORTANT',
      tone: 'standard',
      text: `Check the Class 12 passing-year eligibility rule in the official IAT ${DOX_META.cycleYear} brochure before counselling. Candidates who passed Class 12 in earlier years may not be eligible.`,
    });

    if (
      selections.dropperYears === '2 years' ||
      selections.dropperYears === '3 or more years'
    ) {
      statusNotices.push({
        label: 'IMPORTANT',
        tone: 'standard',
        text: 'Eligibility depends on your Class 12 year of passing as stated in the official brochure. Please confirm your eligibility on the official website before making any decision.',
      });
      statusNotices.push({
        label: 'NOTE',
        tone: 'standard',
        text: 'Keep your earlier marksheets organised in year order and keep extra self-attested copies.',
      });
    }
  }
  statusNotices.push({
    label: 'NOTE',
    tone: 'standard',
    text: 'Verify your eligibility conditions, including Class 12 passing year and marks, in the official brochure.',
  });

  // Section 4: Keep Original Documents Ready for Later Verification
  const verificationItems: DoxChecklistItem[] = [
    { id: 'ver-10', text: 'Class 10 marksheet' },
    { id: 'ver-12', text: 'Class 12 marksheet' },
    { id: 'ver-passing', text: 'Passing certificates (if separate)' },
    { id: 'ver-id', text: 'Aadhaar / PAN or other government ID' },
  ];

  if (category !== 'General') {
    verificationItems.push({
      id: 'ver-cat',
      text: `${category} category certificate (original matching your application)`,
    });
  }
  if (selections.isKashmiriMigrant) {
    verificationItems.push({
      id: 'ver-km',
      text: 'Kashmiri Migrant (KM) certificate',
    });
  }
  if (selections.hasPwd) {
    verificationItems.push({
      id: 'ver-pwd',
      text: 'PwD / disability certificate',
    });
  }

  verificationItems.push(
    { id: 'ver-tc', text: 'Transfer Certificate (TC)' },
    {
      id: 'ver-birth',
      text: 'Birth certificate (generally not necessary)',
    },
    {
      id: 'ver-migration',
      text: 'Migration Certificate (if applicable)',
    },
    {
      id: 'ver-photos',
      text: '8–10 recent passport-size photographs',
    }
  );

  if (status === 'Dropper') {
    verificationItems.push({
      id: 'ver-improvement',
      text: 'Class 12 Improvement Marksheet / Certificate (if applicable — keep extra focus as a dropper)',
    });
  }

  // Section 5: Web-verified Step-by-Step Physical Verification at Allotted IISER
  const step3Items: string[] = [];
  if (category === 'General') {
    step3Items.push('No reservation category certificate required at the verification desk.');
  } else {
    step3Items.push(
      `Original ${category} certificate matching your IAT application in the prescribed Central Government format.`
    );
  }
  if (selections.hasPwd) {
    step3Items.push(
      'Original PwD / disability certificate issued by the designated medical board/competent authority.'
    );
  }
  if (selections.isKashmiriMigrant) {
    step3Items.push(
      'Original Kashmiri Migrant (KM) / Kashmiri Displaced Families certificate (as specified in the brochure).'
    );
  }
  if (status === 'Dropper') {
    step3Items.push(
      'Gap Certificate / Affidavit (only if requested by your allotted IISER reporting notice).'
    );
    step3Items.push(
      'All earlier Class 12 attempt marksheets arranged in year order with passing-year proof.'
    );
  }

  const physicalVerificationSteps: DoxVerificationStep[] = [
    {
      stepNumber: 'Step 1',
      title: 'Before Travelling: Admission, Exam & Fee Proof Folder',
      note: 'Print clear copies and download institute-specific templates from your allotted IISER portal.',
      items: [
        'Provisional Seat Allotment / Offer Letter printed from the official IISER admission portal.',
        'Final online IAT Application Form (printed and signed by candidate and parent/guardian).',
        'IAT Admit Card / Hall Ticket (keep the exam-day copy with invigilator signature if retained) and IAT Score Card / Rank Card.',
        'Seat Acceptance Fee (SAF) payment receipt and balance/semester admission fee receipt (via portal / SBI Collect).',
        'Duly filled reporting/admission forms downloaded from your allotted IISER website.',
      ],
    },
    {
      stepNumber: 'Step 2',
      title: 'Verification Desk: Identity & Academic Originals',
      note: 'Originals are matched against photocopies. TC / School Leaving / Migration certificates are typically retained by the institute.',
      items: [
        'Class 10 marksheet and passing certificate (serves as primary Date of Birth proof).',
        'Class 12 marksheet and passing certificate (or provisional declaration if officially allowed by the institute).',
        ...(status === 'Dropper'
          ? ['Class 12 Improvement Marksheet / Certificate (if you improved your score).']
          : []),
        'Original Transfer Certificate (TC) / School Leaving Certificate (SLC).',
        'Original Migration Certificate (if issued by your board / applicable).',
        'Valid Government Photo ID — Aadhaar Card (widely requested), or Passport / Voter ID / Driving Licence / PAN.',
      ],
    },
    {
      stepNumber: 'Step 3',
      title: 'Category, Quota & Dropper Verification (Tailored to You)',
      items: step3Items,
    },
    {
      stepNumber: 'Step 4',
      title: 'Medical Fitness, Anti-Ragging & Campus Undertakings',
      note: 'Check your allotted IISER joining booklet for the exact printable forms and doctor signature rules.',
      items: [
        'Medical Examination Report / Physical Fitness Certificate in the allotted IISER format, signed by a Registered Medical Practitioner (RMP) or CMO (check campus circular for whether blood group/insurance proof is requested).',
        'Online Anti-Ragging Affidavit / Undertaking submitted on the official government portal (www.antiragging.in or www.amanmovement.org) — bring the printed Reference ID confirmation signed by both student and parent.',
        'Signed Student & Parent undertakings and Hostel allotment forms (if required on reporting day).',
        'Character Certificate, student bank account / SBI passbook copy (for scholarship or caution deposit refunds), and APAAR ID — keep handy if listed in your campus circular.',
      ],
    },
    {
      stepNumber: 'Step 5',
      title: 'On Reporting Day: Sequence, Photocopies & Original Return',
      items: [
        'Arrange originals in one file and 2–3 complete sets of self-attested photocopies in the exact sequence listed in your allotted IISER reporting notice.',
        'Carry 6–10 recent coloured passport-size photographs (write name and application/roll number lightly on the back only if instructed).',
        'Keep scanned PDF backups of every document and fee receipt on your phone and cloud drive.',
        'Confirm which originals are returned after verification — typically all certificates except original TC / School Leaving / Migration certificates are handed back on the same day.',
      ],
    },
  ];

  const sections: DoxSectionModel[] = [
    {
      id: 'section-1',
      number: '1',
      heading: 'Keep Ready Before Counselling Registration',
      headingSegments: [
        { text: 'Keep Ready Before ', accent: 'default' },
        { text: 'Counselling Registration', accent: 'green' },
      ],
      listStyle: 'numbered',
      items: SECTION_1_REGISTRATION_ITEMS,
      formatGuidance: {
        summary:
          'Keep all documents scanned as PDFs except photograph and signature, which should be JPG/JPEG.',
        sizeNote:
          'Accepted formats and file-size limits can differ. Check the upload page for the exact limits (for example, photograph and signature are often limited to about 200 KB and other documents to about 1 MB).',
        suggestedFilenames: SUGGESTED_FILENAMES,
        filenameNote:
          '(exact doc names are NOT required — these suggested names are just for your convenience)',
      },
      notices: [
        {
          label: 'NOTE',
          tone: 'standard',
          text: 'Verify this list against the official IAT information brochure and counselling notice. Document requirements can change every year.',
        },
      ],
    },
    {
      id: 'section-2',
      number: '2',
      heading: 'Your Category Documents',
      headingSegments: [
        { text: 'Your ', accent: 'default' },
        { text: 'Category Documents', accent: 'green' },
      ],
      listStyle: 'numbered',
      plainParagraphs: categoryParagraphs.length > 0 ? categoryParagraphs : undefined,
      items: categoryItems.length > 0 ? categoryItems : undefined,
      notices: categoryNotices,
    },
    {
      id: 'section-3',
      number: '3',
      heading: `Your Status: ${status}`,
      headingSegments: [
        { text: 'Your Status: ', accent: 'default' },
        { text: status, accent: 'green' },
      ],
      intro: status === 'Dropper' ? 'Keep ready if applicable:' : undefined,
      listStyle: 'numbered',
      plainParagraphs: statusParagraphs.length > 0 ? statusParagraphs : undefined,
      items: statusItems.length > 0 ? statusItems : undefined,
      notices: statusNotices.length > 0 ? statusNotices : undefined,
    },
    {
      id: 'section-4',
      number: '4',
      heading: 'Keep Original Documents Ready for Later Verification',
      headingSegments: [
        { text: 'Keep ', accent: 'default' },
        { text: 'Original ', accent: 'green' },
        { text: 'Documents ', accent: 'default' },
        { text: 'Ready ', accent: 'green' },
        { text: 'for Later Verification', accent: 'default' },
      ],
      intro: 'Required after the offer and campus reporting stage:',
      listStyle: 'numbered',
      items: verificationItems,
      highlightedAdvice: {
        label: 'IMPORTANT',
        tone: 'yellow',
        text: 'Keep 2–3 self-attested photocopies of all academic, ID and category documents. If you get selected you may need them later.',
      },
      notices: [
        {
          label: 'NOTE',
          tone: 'standard',
          text: 'Verify the exact list in the reporting notice of your allotted IISER.',
        },
      ],
    },
    {
      id: 'section-5',
      number: '5',
      heading: 'Physical Verification at Allotted IISER (Step-by-Step)',
      headingSegments: [
        { text: 'Physical Verification at ', accent: 'default' },
        { text: 'Allotted IISER (Step-by-Step)', accent: 'green' },
      ],
      intro:
        "Based on previous years' information. Always follow the official notice of your allotted IISER.",
      verificationSteps: physicalVerificationSteps,
      notices: [
        {
          label: 'NOTE',
          tone: 'standard',
          text: 'Exact form templates, medical insurance rules, and document ordering vary slightly across IISER Pune, Kolkata, Mohali, Bhopal, Thiruvananthapuram, Tirupati, and Berhampur. Always follow the official Reporting Notice published by your allotted IISER before travelling.',
        },
        {
          label: 'NOTE',
          tone: 'standard',
          text: "Follow your allotted IISER's official reporting notice, because campus requirements can differ.",
        },
      ],
    },
    {
      id: 'section-6',
      number: '6',
      heading: 'NOT Required During Initial Registration',
      headingSegments: [
        { text: 'NOT ', accent: 'red' },
        { text: 'Required During Initial ', accent: 'default' },
        { text: 'Registration', accent: 'red' },
      ],
      smallTextNote:
        'Keep these handy only if the allotted IISER or the official notice asks for them later.',
      listStyle: 'bullet',
      items: SECTION_6_NOT_REQUIRED_ITEMS,
      notices: [
        {
          label: 'NOTE',
          tone: 'standard',
          text: 'Verify with the official notice whether any of these are needed for your case.',
        },
      ],
      overrideLine:
        'Requirements differ by campus and year. Always follow the notice of the IISER that allots you a seat.',
    },
    {
      id: 'section-7',
      number: '7',
      heading: 'Important Notices',
      headingSegments: [
        { text: 'Important ', accent: 'default' },
        { text: 'Notices', accent: 'red' },
      ],
      notices: SECTION_7_IMPORTANT_NOTICES,
    },
    {
      id: 'section-8',
      number: '8',
      heading: 'Official Links and How to Verify',
      headingSegments: [
        { text: 'Official Links and ', accent: 'default' },
        { text: 'How to Verify', accent: 'green' },
      ],
      officialLinks: [
        {
          label: 'Official IISER Admission Website',
          url: DOX_META.officialPortalUrl,
          guidance:
            'Open the current IAT Information Brochure and the counselling notices directly from the official homepage. Also check the notices on the website of the IISER you are allotted.',
        },
      ],
      doubleCheckSteps: SECTION_8_DOUBLE_CHECK_STEPS,
      overrideLine:
        'Requirements can change every year. The official notice always overrides this checklist.',
    },
  ];

  return {
    title: DOX_META.title,
    subtitle: DOX_META.subtitle,
    brandTopRight: DOX_META.brandTopRight,
    brandSubLabel: DOX_META.brandSubLabel,
    brandWordmarkMain: DOX_META.brandWordmarkMain,
    brandWordmarkSuffix: DOX_META.brandWordmarkSuffix,
    brandFullName: DOX_META.brandFullName,
    includeVerifiedStamp: true,
    cycleLabel: DOX_META.cycleLabel,
    versionLabel: DOX_META.versionLabel,
    lastCheckedDate: DOX_META.lastCheckedDate,
    generatedDateLabel,
    filename: buildDoxChecklistFilename(selections),
    selectionSummaryLines,
    sections,
    closingCheerLine: DOX_META.closingCheerLine,
    disclaimer: {
      heading: 'Disclaimer',
      paragraphs: [
        `This checklist is an independent student-guidance resource prepared by NSICGP / Anand IISER and is NOT an official document of IISERs or the IISER admission authority. It is not affiliated with or endorsed by IISERs or any government body.`,
        `This checklist is based on information available at the time of generating (${generatedDateLabel}). Rules, formats, dates and document requirements can change without notice. You must verify everything on the official website and notices.`,
        `No responsibility or liability is accepted for any missed documents, rejected applications, lost seats or decisions made using this checklist. Final requirements are decided only by the official authorities. This checklist is not legal or professional advice.`,
      ],
      privacyLine: 'Your selections are not stored on our servers.',
    },
  };
}
