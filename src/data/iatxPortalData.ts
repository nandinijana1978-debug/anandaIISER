export type PageId =
  | 'home'
  | 'counselling'
  | 'institutes'
  | 'internship-hunt'
  | 'career'
  | 'notice-board'
  | 'subscription'
  | 'college-space'
  | 'rank-predictor'
  | 'college-decider'
  | 'roadmap-generator'
  | 'my-account'
  | 'admin';

export type InstituteCategory = 'all' | 'iiser' | 'research' | 'iit-cmi';

export interface InstituteRecord {
  id: string;
  name: string;
  shortName: string;
  monogram: string;
  category: Exclude<InstituteCategory, 'all'>;
  categoryLabel: string;
  location: string;
  established: string;
  logoUrl: string;
  officialUrl: string;
  officialLabel: string;
  introduction: string;
  programs: string[];
  admissionDetails: string;
  notableFeatures: string[];
}

export type CounsellingIconKey =
  | 'assignment'
  | 'support'
  | 'description'
  | 'lock'
  | 'target'
  | 'school'
  | 'check'
  | 'event'
  | 'fee';

export interface CounsellingResource {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  icon: CounsellingIconKey;
  actionType: 'modal' | 'subscription' | 'external';
  externalUrl?: string;
  highlighted?: boolean;
  guideSummary: string;
  checklist: string[];
  officialNote?: string;
}

export interface ExamUpdateItem {
  category: string;
  title: string;
  description: string;
  dateInfo: string;
}

export interface ExamUpdateTab {
  id: 'iat' | 'nest' | 'jee' | 'all';
  label: string;
  heading: string;
  subtitle: string;
  sectionTitle: string;
  items: ExamUpdateItem[];
}

export interface PlanFeature {
  label: string;
  included: boolean;
}

export interface SubscriptionPlan {
  id: 'free' | 'nsicgp';
  name: string;
  audience: string;
  price: string;
  duration: string;
  availability: string;
  isPaid: boolean;
  popular?: boolean;
  ctaLabel: string;
  features: PlanFeature[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const BRAND_INFO = {
  platformName: 'IATX Edge',
  trademark: '™',
  byline: 'By Anand IISERwallah',
  creatorName: 'Ananda Jana',
  creatorRole: 'Founder & Mentor',
  creatorInstitution: 'IISER Thiruvananthapuram',
  creatorBio:
    'Solo creator behind Anand IISERwallah and IATX Edge™ — helping students and parents navigate IAT, NEST, IISER counselling, and science admissions with verified, first-hand guidance.',
};

export const INSTITUTE_CATEGORIES: { id: InstituteCategory; label: string }[] = [
  { id: 'all', label: 'All (12)' },
  { id: 'iiser', label: 'IISERs (7)' },
  { id: 'research', label: 'IISc & IACS (2)' },
  { id: 'iit-cmi', label: 'IITs & CMI (3)' },
];

export const INSTITUTES: InstituteRecord[] = [
  {
    id: 'iisc',
    name: 'IISc Bangalore',
    shortName: 'IISc Bangalore',
    monogram: 'IISc',
    category: 'research',
    categoryLabel: 'Premier Research University',
    location: 'Bengaluru, Karnataka',
    established: '1909',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/3/3b/Indian_Institute_of_Science_2019_logo.svg',
    officialUrl: 'https://admissions.iisc.ac.in',
    officialLabel: 'admissions.iisc.ac.in',
    introduction:
      'The Indian Institute of Science (IISc), established in 1909 in Bengaluru, Karnataka, is a premier public research university renowned for its excellence in science and engineering education and research. It is one of India’s oldest and most prestigious institutions, fostering cutting-edge research and innovation.',
    programs: [
      'Four-year Bachelor of Science (Research) program',
      'B.Tech in Mathematics & Computing',
      'M.Tech, M.Sc, Ph.D., and integrated Ph.D. programs in various disciplines',
    ],
    admissionDetails:
      'Applications for the B.Sc. (Research) program rely on JEE Main, JEE Advanced, IAT, or NEET scores. B.Tech admissions rely on JEE Advanced scores, followed by institute counselling rounds.',
    notableFeatures: [
      'Consistently ranked as India’s top university by NIRF and major ranking agencies.',
      'Strong research focus with numerous patents and high-impact publications.',
      'Faculty includes leading scientists and engineers with global collaborations.',
    ],
  },
  {
    id: 'iiser-pune',
    name: 'IISER Pune',
    shortName: 'IISER Pune',
    monogram: 'IPN',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Pune, Maharashtra',
    established: '2006',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/7/7e/Indian_Institute_of_Science_Education_and_Research%2C_Pune_logo.svg',
    officialUrl: 'https://www.iiserpune.ac.in',
    officialLabel: 'iiserpune.ac.in',
    introduction:
      'Established in 2006 in Pune, Maharashtra, the Indian Institute of Science Education and Research (IISER) Pune is dedicated to advancing science education and research. It fosters an interdisciplinary approach, nurturing curiosity and creativity.',
    programs: [
      'Five-year BS-MS dual degree program in Biology, Chemistry, Physics, and Mathematics',
      'Ph.D. programs in multiple disciplines',
      'Integrated Ph.D. (iPhD) program',
    ],
    admissionDetails:
      'BS-MS admissions are conducted through the IISER Aptitude Test (IAT). Ph.D. admissions involve departmental screening and interviews on the official portal.',
    notableFeatures: [
      'Ranked 42 overall and 29 in research by NIRF 2024.',
      'Collaborations with national and international research organizations.',
      'Offers postdoctoral positions in Data Science and Mathematics.',
    ],
  },
  {
    id: 'iiser-bhopal',
    name: 'IISER Bhopal',
    shortName: 'IISER Bhopal',
    monogram: 'IBH',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Bhopal, Madhya Pradesh',
    established: '2008',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/3/30/IISERB_logo.png',
    officialUrl: 'https://www.iiserb.ac.in',
    officialLabel: 'iiserb.ac.in',
    introduction:
      'Founded in 2008 in Bhopal, Madhya Pradesh, IISER Bhopal is a leading institute for science education and research, emphasizing interdisciplinary learning and innovation.',
    programs: [
      'Five-year BS-MS dual degree program in various sciences',
      'Four-year BS in Economic Sciences',
      'Four-year B.Tech in Chemical Engineering, Data Science & Engineering, and Electrical Engineering & Computer Science',
      'M.Sc in Biotechnology, Chemistry, and Mathematics',
      'Ph.D. and Integrated Ph.D. programs',
    ],
    admissionDetails:
      'BS-MS, BS, and B.Tech admissions are through the IISER Aptitude Test (IAT). M.Sc admissions are via Centralized Counselling (CCMN), alongside institute Ph.D. admission cycles.',
    notableFeatures: [
      'Faculty honored with INSA Associate Fellows and Young Associate awards.',
      'Notable research spans tactile sensing, materials, and environmental pollutants.',
      'Strong placement outcomes across BS and BS-MS cohorts.',
    ],
  },
  {
    id: 'iiser-mohali',
    name: 'IISER Mohali',
    shortName: 'IISER Mohali',
    monogram: 'IMH',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Mohali, Punjab',
    established: '2007',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/e/e4/IISER-Mohali_Logo.svg',
    officialUrl: 'https://www.iisermohali.ac.in',
    officialLabel: 'iisermohali.ac.in',
    introduction:
      'Established in 2007 in Mohali, Punjab, IISER Mohali is known for its rigorous academic programs and strong research focus in basic sciences.',
    programs: [
      'Five-year BS-MS dual degree program in various sciences',
      'Ph.D. programs in Biological, Chemical, Physical, Earth, and Environmental Sciences',
      'Integrated Ph.D. program',
    ],
    admissionDetails:
      'BS-MS admissions are through the IISER Aptitude Test (IAT). Ph.D. admissions accept national fellowships such as CSIR-UGC-JRF, and a Summer Research Program runs annually.',
    notableFeatures: [
      'Faculty publications in Nature Communications and Dalton Transactions.',
      'Strong interdisciplinary research environment across fundamental sciences.',
      'Annual Summer Research Program open to undergraduate and M.Sc students.',
    ],
  },
  {
    id: 'iiser-kolkata',
    name: 'IISER Kolkata',
    shortName: 'IISER Kolkata',
    monogram: 'IKL',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Mohanpur, West Bengal',
    established: '2006',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/9/90/IISER-K_Logo.svg',
    officialUrl: 'https://www.iiserkol.ac.in',
    officialLabel: 'iiserkol.ac.in',
    introduction:
      'Founded in 2006 in Mohanpur, West Bengal, IISER Kolkata is a leading institute for science education and research, known for its interdisciplinary approach.',
    programs: [
      'Five-year BS-MS dual degree program in various sciences',
      'Five-year BS-MS in Computational and Data Sciences',
      'Ph.D. and Integrated Ph.D. programs',
      'M.Sc programs',
    ],
    admissionDetails:
      'BS-MS admissions are through the IISER Aptitude Test (IAT). M.Sc and Ph.D. admissions are handled through dedicated portals on the institute website.',
    notableFeatures: [
      'Ranked 40 in research and 43 overall by NIRF 2023.',
      'Unique BS-MS program in Computational and Data Sciences.',
      'Home to four research centers including the Centre of Excellence in Space Sciences India.',
    ],
  },
  {
    id: 'iiser-thiruvananthapuram',
    name: 'IISER Thiruvananthapuram',
    shortName: 'IISER TVM',
    monogram: 'TVM',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Vithura, Kerala',
    established: '2008',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/d/de/IISER_Thiruvananthapuram_Logo.svg',
    officialUrl: 'https://www.iisertvm.ac.in',
    officialLabel: 'iisertvm.ac.in',
    introduction:
      'Established in 2008 in Vithura, Kerala, IISER Thiruvananthapuram (IISER TVM) is dedicated to scientific research and education, with a strong focus on interdisciplinary learning.',
    programs: [
      'Five-year BS-MS dual degree program in Biology, Chemistry, Physics, and Mathematics',
      'M.Sc programs in Biology, Chemistry, Mathematics, and Physics',
      'Ph.D. and Integrated Ph.D. programs',
    ],
    admissionDetails:
      'BS-MS admissions are conducted through the IISER Aptitude Test (IAT) with multi-round seat allotment lists. Ph.D. admissions involve written screening and interviews.',
    notableFeatures: [
      'Supports education loans under the PM-Vidyalaxmi Scheme.',
      'Faculty recognized with national honors including the CRSI Bronze Medal.',
      'Modern campus laboratories, central library, and residential science community.',
    ],
  },
  {
    id: 'iiser-tirupati',
    name: 'IISER Tirupati',
    shortName: 'IISER Tirupati',
    monogram: 'ITP',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Tirupati, Andhra Pradesh',
    established: '2015',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/1/1e/IISER_Tirupati_logo.png',
    officialUrl: 'https://www.iisertirupati.ac.in',
    officialLabel: 'iisertirupati.ac.in',
    introduction:
      'Founded in 2015 in Tirupati, Andhra Pradesh, IISER Tirupati is a growing institute focused on integrating classroom teaching with state-of-the-art research.',
    programs: [
      'Five-year BS-MS dual degree program in various sciences',
      'Four-year BS in Economic and Statistical Sciences',
      'Ph.D. and Integrated Ph.D. programs',
    ],
    admissionDetails:
      'BS-MS and BS admissions are through the IISER Aptitude Test (IAT). Ph.D. admissions follow institute eligibility guidelines and interview rounds.',
    notableFeatures: [
      'Distinctive BS in Economic and Statistical Sciences program.',
      'Modern research laboratories and computational facilities.',
      'National fellowship support available for eligible Ph.D. scholars.',
    ],
  },
  {
    id: 'iiser-berhampur',
    name: 'IISER Berhampur',
    shortName: 'IISER Berhampur',
    monogram: 'IBP',
    category: 'iiser',
    categoryLabel: 'IISER',
    location: 'Berhampur, Odisha',
    established: '2016',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/4/43/Indian_Institute_of_Science_Education_and_Research_Berhampur_Logo.svg',
    officialUrl: 'https://www.iiserbpr.ac.in',
    officialLabel: 'iiserbpr.ac.in',
    introduction:
      'Established in 2016 in Berhampur, Odisha, IISER Berhampur is a young institute rapidly gaining recognition for its research and educational excellence in basic sciences.',
    programs: [
      'Five-year BS-MS dual degree program in various sciences',
      'Ph.D. and Integrated Ph.D. programs',
    ],
    admissionDetails:
      'BS-MS admissions are through the IISER Aptitude Test (IAT), alongside regular Ph.D. admission cycles announced on the institute website.',
    notableFeatures: [
      'Modern laboratories and a collaborative academic community.',
      'Strong focus on fundamental sciences with hands-on research training.',
      'Active Project Scientist and JRF research opportunities.',
    ],
  },
  {
    id: 'cmi',
    name: 'Chennai Mathematical Institute (CMI)',
    shortName: 'CMI',
    monogram: 'CMI',
    category: 'iit-cmi',
    categoryLabel: 'Mathematical Sciences',
    location: 'Chennai, Tamil Nadu',
    established: '1989',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/commons/6/6c/Chennai_Mathematical_Institute_logo_svg.svg',
    officialUrl: 'https://www.cmi.ac.in',
    officialLabel: 'cmi.ac.in',
    introduction:
      'Founded in 1989 in Chennai, Tamil Nadu, Chennai Mathematical Institute (CMI) is a center of excellence for teaching and research in mathematical sciences, recognized as a deemed university since 2006.',
    programs: [
      'B.Sc. (Hons) in Mathematics and Computer Science',
      'B.Sc. (Hons) in Mathematics and Physics',
      'M.Sc. in Mathematics, Computer Science, and Data Science',
      'Ph.D. programs in Mathematics and Computer Science',
    ],
    admissionDetails:
      'Admission is conducted through a dedicated written entrance examination conducted directly by CMI. Check the official information brochure for annual dates and eligibility.',
    notableFeatures: [
      'Renowned globally for research in algebraic geometry and mathematical sciences.',
      'Rigorous undergraduate curriculum bridging pure theory and active research.',
      'Partnerships with leading institutions including BIRS and the Kohli Centre of Excellence.',
    ],
  },
  {
    id: 'iacs',
    name: 'IACS Kolkata',
    shortName: 'IACS Kolkata',
    monogram: 'IACS',
    category: 'research',
    categoryLabel: 'Premier Research Institute',
    location: 'Kolkata, West Bengal',
    established: '1876',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/7/7c/Indian_Association_for_the_Cultivation_of_Science_Logo.svg',
    officialUrl: 'https://www.iacs.res.in',
    officialLabel: 'iacs.res.in',
    introduction:
      'The Indian Association for the Cultivation of Science (IACS), established in 1876 in Kolkata, West Bengal, is Asia’s oldest scientific research institute, famous for the discovery of the Raman Effect by C.V. Raman.',
    programs: [
      'Integrated Bachelor’s-Master’s Program in Science',
      'Master’s / Integrated Master’s-Ph.D. Program in Science',
      'Ph.D. programs in Chemical, Biological, and Physical Sciences',
    ],
    admissionDetails:
      'Admissions run through the institute’s UPST and MPST entrance examinations followed by interviews for shortlisted candidates.',
    notableFeatures: [
      'Birthplace of the Nobel Prize-winning Raman Effect discovery.',
      'Deep focus on fundamental experimental and theoretical science.',
      'Hosts international schools and symposia across physics, chemistry, and biology.',
    ],
  },
  {
    id: 'iit-madras',
    name: 'IIT Madras',
    shortName: 'IIT Madras',
    monogram: 'IITM',
    category: 'iit-cmi',
    categoryLabel: 'IIT',
    location: 'Chennai, Tamil Nadu',
    established: '1959',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/6/69/IIT_Madras_Logo.svg',
    officialUrl: 'https://www.iitm.ac.in',
    officialLabel: 'iitm.ac.in',
    introduction:
      'Indian Institute of Technology Madras (IIT Madras), established in 1959 in Chennai, Tamil Nadu, is a leading public technical and research university known for excellence in engineering and science.',
    programs: [
      'B.Tech programs in various engineering disciplines',
      'BS in Data Science and Applications, and Electronic Systems',
      'Integrated M.Tech, M.Sc, and Ph.D. programs',
    ],
    admissionDetails:
      'On-campus B.Tech admissions are through JEE Advanced. BS degree programs run multiple intake terms via their dedicated admissions portal.',
    notableFeatures: [
      'Ranked #1 in Engineering by NIRF 2024.',
      'Industry-leading research ecosystem with extensive patents and publications.',
      'Strong scholarship options and global student exchange collaborations.',
    ],
  },
  {
    id: 'iit-guwahati',
    name: 'IIT Guwahati',
    shortName: 'IIT Guwahati',
    monogram: 'IITG',
    category: 'iit-cmi',
    categoryLabel: 'IIT',
    location: 'Guwahati, Assam',
    established: '1994',
    logoUrl:
      'https://upload.wikimedia.org/wikipedia/en/1/12/IIT_Guwahati_Logo.svg',
    officialUrl: 'https://www.iitg.ac.in',
    officialLabel: 'iitg.ac.in',
    introduction:
      'Indian Institute of Technology Guwahati (IIT Guwahati), established in 1994 in Guwahati, Assam, is a premier institute known for contributions to engineering, technology, and science education.',
    programs: [
      'B.Tech programs in various engineering disciplines',
      'Four-year BS in Biomedical Science and Engineering',
      'M.Tech, M.Des, MS(R), MA, and Ph.D. programs',
    ],
    admissionDetails:
      'B.Tech admissions are through JEE Advanced. The BS in Biomedical Science and Engineering program accepts IAT scores alongside its dedicated counselling schedule.',
    notableFeatures: [
      'Ranked 7 in Engineering and 9 overall by NIRF 2024.',
      'Multiple merit fellowships and institute scholarships across degree programs.',
      'Home to the first research park in Northeast India.',
    ],
  },
];

export const COUNSELLING_RESOURCES: CounsellingResource[] = [
  {
    id: 'iat-process',
    title: 'IAT Counselling Process Free',
    subtitle: 'Step-by-step guide for counselling procedure',
    status: 'Active Process',
    icon: 'assignment',
    actionType: 'modal',
    guideSummary:
      'Walk through the complete IISER Aptitude Test counselling workflow from rank publication and preference order submission to round-by-round seat allocation and final reporting.',
    checklist: [
      'Log in to the official IISER admissions portal and verify your rank card and category details.',
      'Lock your preference order carefully — higher preferences are always prioritized if you float.',
      'Respond within the deadline in every round by choosing Freeze, Float, or Withdraw.',
      'Pay the Seat Acceptance Fee (SAF) promptly to keep your allotted seat active across rounds.',
      'Download the provisional offer letter and keep original documents ready for campus verification.',
    ],
    officialNote: 'Always cross-check exact round timings on iiseradmission.in.',
  },
  {
    id: 'paid-support',
    title: 'NSICGP Paid Counselling Guide',
    subtitle: 'Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027.',
    status: 'Advance Booking Open · ₹139',
    icon: 'support',
    actionType: 'subscription',
    highlighted: true,
    guideSummary: '',
    checklist: [],
  },
  {
    id: 'iat-documents',
    title: 'IAT Document Formats',
    subtitle: 'Required documents & specifications',
    status: 'Documentation',
    icon: 'description',
    actionType: 'modal',
    guideSummary:
      'Prepare correctly formatted certificates and IDs before counselling opens so your seat verification is never delayed or rejected.',
    checklist: [
      'Class 10 and Class 12 mark sheets / passing certificates (clear PDF scans).',
      'Valid category certificate (OBC-NCL / EWS / SC / ST / PwD / KM) in the prescribed central format and issue date window.',
      'Government photo ID (Aadhaar / Passport / Voter ID) matching your application name.',
      'IAT admit card, rank card, and Seat Acceptance Fee payment receipt.',
      'Medical fitness certificate and anti-ragging undertakings required during physical reporting.',
    ],
  },
  {
    id: 'decision-form',
    title: 'How to Fill IAT Decision Making Form',
    subtitle: 'Seat allocation options & procedures',
    status: 'Choice Options',
    icon: 'lock',
    actionType: 'modal',
    guideSummary:
      'Understanding Freeze vs. Float decisions prevents accidentally losing your preferred IISER upgrade or forfeiting your current seat.',
    checklist: [
      'Choose FREEZE only when you are fully satisfied with the allotted IISER and do not want higher preferences.',
      'Choose FLOAT if you want to hold your current seat while remaining eligible for upgrades above it in your preference list.',
      'Remember: you cannot move downward in your preference order once allotted a higher choice.',
      'Submit and save the confirmation screenshot/PDF before the decision window closes.',
    ],
  },
  {
    id: 'nest-eoi',
    title: 'NEST EOI Registration',
    subtitle: 'Expression of Interest for NEST exam',
    status: 'Registration Open',
    icon: 'target',
    actionType: 'modal',
    guideSummary:
      'After NEST results, candidates must submit an Expression of Interest (EOI) within the stipulated window to participate in NISER and UM-DAE CEBS counselling rounds.',
    checklist: [
      'Check your category-wise SMAS/percentile qualification status against official NEST cutoffs.',
      'Submit the online EOI form separately for NISER Bhubaneswar and UM-DAE CEBS Mumbai if eligible.',
      'Verify contact email and phone number since admission round alerts are sent directly.',
      'Missing the EOI deadline disqualifies you from subsequent offline/online merit rounds.',
    ],
  },
  {
    id: 'nest-counselling',
    title: 'NEST Counselling',
    subtitle: 'NISER & CEBS admission process',
    status: 'Post-NEST',
    icon: 'school',
    actionType: 'modal',
    guideSummary:
      'Overview of seat allotment, waiting list movement, document checks, and reporting stages for NISER Bhubaneswar and UM-DAE CEBS Mumbai.',
    checklist: [
      'Track merit list invitations published separately by NISER and CEBS.',
      'Bring original academic certificates, NEST scorecard, and prescribed category formats.',
      'Complete admission fee payment immediately upon confirming your seat during the round.',
      'Monitor waiting-list / spot round notices if you are close to the cutoff rank.',
    ],
  },
  {
    id: 'eligibility',
    title: 'Eligibility Criteria',
    subtitle: 'Academic & age requirements',
    status: 'Requirements',
    icon: 'check',
    actionType: 'modal',
    guideSummary:
      'Verify academic stream requirements, board percentage cutoffs, passing year windows, and nationality criteria before applying for IAT or NEST.',
    checklist: [
      'Class 12 (or equivalent) completed in the eligible science stream years defined in the official brochure.',
      'Meet the minimum aggregate marks requirement (60% General/OBC-NCL/EWS; 55% SC/ST/PwD — confirm latest brochure).',
      'At least three subjects among Physics, Chemistry, Mathematics, and Biology in Class 12.',
      'Additional institute-specific rules apply for B.Tech/BS programs (e.g., Mathematics requirement for specific tracks).',
    ],
  },
  {
    id: 'important-dates',
    title: 'Important Dates',
    subtitle: 'Key deadlines & examination schedule',
    status: 'Official Portal',
    icon: 'event',
    actionType: 'external',
    externalUrl: 'https://www.iiseradmission.in',
    guideSummary: '',
    checklist: [],
  },
  {
    id: 'fee-scholarships',
    title: 'Fee & Scholarships',
    subtitle: 'Tuition fees & financial assistance',
    status: 'Financial Aid',
    icon: 'fee',
    actionType: 'modal',
    guideSummary:
      'Plan your semester budget with clarity around tuition waivers, hostel/mess dues, and central scholarship/loan pathways available to IISER and NISER students.',
    checklist: [
      'SC/ST/PwD students generally receive 100% tuition fee waivers at IISERs (hostel, mess, and other charges still apply).',
      'Education loan pathways such as the PM-Vidyalaxmi Scheme support eligible BS-MS entrants.',
      'Explore DST-INSPIRE and institute merit-cum-means scholarships based on official annual criteria.',
      'Note the Seat Acceptance Fee (SAF) component — it is adjusted against your first-semester fees upon joining.',
    ],
  },
];

export const EXAM_UPDATE_TABS: ExamUpdateTab[] = [
  {
    id: 'iat',
    label: 'IAT Updates',
    heading: 'Latest IAT Updates',
    subtitle: 'Stay updated with IISER Aptitude Test notifications and prep notes.',
    sectionTitle: 'Important Announcements',
    items: [
      {
        category: 'IAT ADMISSIONS',
        title: 'IAT Application & Counselling Process Guide',
        description:
          'Complete walkthrough of IAT registration, preference ordering, and eligibility checks for all 7 IISERs, IISc, and participating BS programs.',
        dateInfo: 'Check official timeline at iiseradmission.in',
      },
      {
        category: 'IAT PREP',
        title: 'IAT Preparation Strategy and Study Plan',
        description:
          'High-yield topic focus, PCB/PCM balancing strategy, and mock analysis workflow shared on Anand IISERwallah.',
        dateInfo: 'Updated regularly during admission season',
      },
    ],
  },
  {
    id: 'nest',
    label: 'NEST News',
    heading: 'NEST Exam Updates',
    subtitle: 'Latest guidance for the National Entrance Screening Test.',
    sectionTitle: 'NEST Notifications',
    items: [
      {
        category: 'NEST EXAM',
        title: 'NEST Pattern, Syllabus & Cutoff Breakdown',
        description:
          'Understand best-three-of-four scoring, section-wise qualification, and how EOI registration works for NISER & UM-DAE CEBS.',
        dateInfo: 'Verify official schedule on nestexam.in',
      },
      {
        category: 'NEST COUNSELLING',
        title: 'Post-NEST EOI & Merit List Checklist',
        description:
          'Keep your documents, category certificates, and portal alerts ready before merit invitations open.',
        dateInfo: 'Post-result admission window',
      },
    ],
  },
  {
    id: 'jee',
    label: 'JEE Information',
    heading: 'JEE Exam Information',
    subtitle: 'Guidance connecting JEE Main & Advanced with research institutes.',
    sectionTitle: 'JEE Updates',
    items: [
      {
        category: 'JEE MAIN',
        title: 'Using JEE Main Score for Research Admissions',
        description:
          'Review how JEE Main ranks pair with institute-specific pathways alongside IAT and NEST backup options.',
        dateInfo: 'Session 1 & Session 2 cycles',
      },
      {
        category: 'JEE ADVANCED',
        title: 'IISc Bangalore, IIT Madras & IIT Guwahati Routes',
        description:
          'Compare B.Sc. (Research), B.Tech, and interdisciplinary science programs across top IITs and IISc.',
        dateInfo: 'Annual JoSAA & institute portals',
      },
    ],
  },
  {
    id: 'all',
    label: 'All Updates',
    heading: 'All Exam & Counselling Highlights',
    subtitle: 'Combined snapshot across IAT, NEST, and JEE admission pathways.',
    sectionTitle: 'Quick Reference Board',
    items: [
      {
        category: 'IAT',
        title: 'Preference Order Strategy Before Round 1',
        description:
          'Compare research culture, campus life, BS vs BS-MS degrees, and B.Tech tracks before locking your order.',
        dateInfo: 'IAT Counselling Phase',
      },
      {
        category: 'NEST',
        title: 'EOI Submission Reminder for NISER & CEBS',
        description:
          'Do not miss the Expression of Interest window after NEST results are declared.',
        dateInfo: 'Post-NEST Phase',
      },
      {
        category: 'DOCUMENTS',
        title: 'Category & Central Format Certificate Verification',
        description:
          'Prepare OBC-NCL / EWS / SC / ST / PwD documents early to avoid verification delays.',
        dateInfo: 'Required for all rounds',
      },
      {
        category: 'FREE vs PAID GUIDE',
        title: 'Free Resources vs. NSICGP Paid Guide',
        description:
          'All 10 College Space degree inventories, the 12-campus directory, and IAT/NEST checklists are free. For NSICGP, Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027.',
        dateInfo: 'Counselling begins 7 June 2027',
      },
    ],
  },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'IATX Edge Free Access',
    audience: 'Open immediately for all students & parents',
    price: '₹0',
    duration: 'Always free',
    availability: 'Available now',
    isPaid: false,
    ctaLabel: 'Open College Space',
    features: [
      { label: 'All 10 College Space degree inventories & roadmaps', included: true },
      { label: 'Interactive CGPA calculator & skill checklists', included: true },
      { label: '12-campus IISER, IISc, IACS, IIT & CMI directory', included: true },
      { label: 'Free IAT & NEST counselling checklists & document formats', included: true },
      { label: '143+ YouTube video guides by Anand IISERwallah', included: true },
      { label: 'NSICGP choice filling PDF & private cohort groups', included: false },
    ],
  },
  {
    id: 'nsicgp',
    name: 'NSICGP Paid Guide',
    audience: 'Seasonal starter package (Season 2 · 2027)',
    price: '₹139',
    duration: 'One-time · Season 2',
    availability: 'Season 2 advance booking open · Begins 7 June 2027',
    isPaid: true,
    popular: true,
    ctaLabel: 'Advance Book (₹139)',
    features: [
      { label: 'Everything in IATX Edge Free Access', included: true },
      { label: 'Telegram & Discord separate group access', included: true },
      { label: 'Structured choice filling PDF for BS-MS & BS tracks', included: true },
      { label: 'Counselling resources & IISER guidance materials', included: true },
      { label: 'Post-IISER career guidance resources', included: true },
      { label: 'Free Machine Learning (ML) community group access', included: true },
    ],
  },
];

export const SUBSCRIPTION_FAQS: FaqItem[] = [
  {
    id: 'free-access',
    question: 'Do I need to pay to use College Space or the Institute Directory?',
    answer:
      'No. All ten College Space degree inventories, curriculum roadmaps, the CGPA calculator, the 12-campus institute directory, and the IAT/NEST checklists on the Counselling Help page are completely free with no subscription or login required.',
  },
  {
    id: 'nsicgp-contents',
    question: 'What is included in the paid NSICGP Counselling Guide (₹139)?',
    answer:
      'Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027. The seasonal NSICGP Starter Package (₹139 one-time) provides Telegram and Discord separate group access, counselling resources, a structured choice filling PDF, IISER guidance materials, and post-IISER career resources along with free ML group access.',
  },
  {
    id: 'availability',
    question: 'Is Season 2 advance booking open right now?',
    answer:
      'Yes. Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027. You can book via the Google Form on the Subscription or Student Dashboard page, review Season 1 sample materials on the Counselling Help page, or email anux73569@gmail.com if you have questions.',
  },
];
