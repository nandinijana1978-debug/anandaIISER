/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RoadmapFeatureConfig, SubjectKey } from './types';

export const MANDATORY_DISCLAIMER_TEXT =
  'HEURISTIC STUDY SUGGESTION ONLY — NO GUARANTEE & SOLE STUDENT RESPONSIBILITY: This roadmap is solely a rule-based, heuristic study planning suggestion generated from your self-reported inputs. These suggestions are not final, authoritative, or a substitute for your own judgment, and they do not predict scores, ranks, cut-offs, or guarantee selection or admission into any IISER, NISER, IIT, or medical institution. Every preparation decision and every examination outcome — whether favourable or unfavourable — belongs strictly and solely to the student. NSICGP, IATX Edge, and the Anand IISERwallah Team provide this tool strictly as an informational study planning aid and assume zero responsibility or liability for any academic, counselling, or examination outcome arising from following or relying upon these suggestions. Verify all official 2027 dates and syllabi directly from official conducting authorities.';

export const DEFAULT_ROADMAP_FEATURE_CONFIG: RoadmapFeatureConfig = {
  enabled: false,
  seasonLabel: '2027',
  contentVersionLabel: 'Content v2 · Updated Dec 2026',
  examDates: {
    iatDate: '2027-06-06',
    iatSyllabusPending: true,
    mockSprintDays: 21,
    defaultBoardStart: '2027-02-15',
    defaultBoardEnd: '2027-03-25',
    jeeMainS1Start: '2027-01-20',
    jeeMainS1End: '2027-01-28',
    jeeMainS2Start: '2027-04-02',
    jeeMainS2End: '2027-04-07',
    jeeMainS2RegistrationClosedNote:
      'JEE Main Session 2 registrations: verify dates on jeemain.nta.nic.in.',
    jeeMainSyllabusPending: false,
    jeeAdvDate: '2027-05-23',
    jeeAdvOrganizer: 'IIT Delhi (on-screen basic calculator introduced)',
    jeeAdvSyllabusPending: true,
    neetDate: '2027-05-02',
    neetProvisional: true,
    neetSyllabusPending: true,
    officialLinks: {
      iat: 'https://www.iiseradmission.in',
      jeeMain: 'https://jeemain.nta.nic.in',
      jeeAdv: 'https://jeeadv.ac.in',
      neet: 'https://exams.nta.ac.in/NEET',
    },
  },
  updatedBy: '',
  updatedAt: new Date().toISOString(),
};

export interface SubjectSyllabusCatalog {
  studyOnceAll: string[];
  jeeMainExtras: string[];
  jeeAdvExtras: string[];
  neetExtras: string[];
  iatExtras: string[];
  notAskedDeleted: string[];
}

export const SYLLABUS_CATALOG: Record<SubjectKey, SubjectSyllabusCatalog> = {
  physics: {
    studyOnceAll: [
      'Kinematics, Laws of Motion, Work, Energy & Power, Rotational Motion, Gravitation',
      'Mechanical Properties of Solids & Fluids, Thermal Properties, Thermodynamics, Kinetic Theory',
      'Oscillations & Waves, Electrostatics, Current Electricity, Magnetism & Matter',
      'Electromagnetic Induction & AC, EM Waves, Optics (Ray & Wave), Dual Nature, Atoms & Nuclei, Semiconductors',
    ],
    jeeMainExtras: [
      'Errors in measurement & Vernier/Screw Gauge experimental skills',
      'Relative velocity in 2D & mixed-formula calculation problems',
    ],
    jeeAdvExtras: [
      'Rigid-body rolling/collisions, Doppler effect & damped oscillations',
      'Black-body radiation laws, RC/LR/LC transient circuits on DC',
    ],
    neetExtras: [
      'High-volume direct formula recall & dimensional analysis checks',
    ],
    iatExtras: [
      'Concept derivation clarity, graph interpretation & analytical reasoning',
    ],
    notAskedDeleted: [
      'Communication Systems (removed from JEE Main & IAT scope)',
    ],
  },
  chemistry: {
    studyOnceAll: [
      'Mole Concept, Atomic Structure, Periodicity, Chemical Bonding, Thermodynamics, Equilibrium, Redox',
      'Organic Basics, Hydrocarbons, Haloalkanes, Alcohols, Carbonyls, Amines',
      'Solutions, Electrochemistry, Kinetics, d- & f-block, Coordination Compounds, Biomolecules',
    ],
    jeeMainExtras: [
      'p-block group trends (Groups 13 to 18) & qualitative salt analysis',
      'Principles of practical chemistry & volumetric titration indicators',
    ],
    jeeAdvExtras: [
      'Solid State, Surface Chemistry, detailed Gas Laws, Hydrogen & s-block',
      'Metallurgy, Polymers & multi-reagent organic synthesis routes',
    ],
    neetExtras: [
      'Direct NCERT factual lines in Biomolecules & coordination nomenclature',
    ],
    iatExtras: [
      'Mechanism-based organic deduction & physical chemistry multi-step reasoning',
    ],
    notAskedDeleted: [
      'Solid state, surface chemistry, polymers & environmental chemistry (outside IAT/JEE Main)',
    ],
  },
  maths: {
    studyOnceAll: [
      'Sets, Relations & Functions, Trigonometric & Inverse Trig Functions',
      'Complex Numbers, Quadratics, Sequences & Series, P&C, Binomial Theorem',
      'Matrices & Determinants, Straight Lines & Conic Sections',
      'Limits, Continuity, Derivatives, AOD, Integrals & Differential Equations',
      'Vectors, 3D Geometry (Lines), Statistics & Probability',
    ],
    jeeMainExtras: [
      'Multi-chapter integration combinations & numerical-value problems',
    ],
    jeeAdvExtras: [
      'Scalar & vector triple products, Rolle/LMVT applications & limit of sums',
      'Geometric conics properties, tangents, normals & functional equations',
    ],
    neetExtras: [],
    iatExtras: [
      'Equation of a plane in 3D, Linear Inequalities & LPP basics',
    ],
    notAskedDeleted: [
      'Mathematical Induction & Mathematical Reasoning (removed)',
    ],
  },
  biology: {
    studyOnceAll: [
      'Diversity in Living World (Biological Classification, Plant & Animal Kingdoms)',
      'Structural Organisation (Morphology & Anatomy) + Cell Biology & Division',
      'Plant Physiology (Photosynthesis, Respiration, Plant Growth)',
      'Human Physiology (Breathing, Circulation, Excretion, Neural & Endocrine Control)',
      'Reproduction, Genetics & Evolution (Molecular Basis of Inheritance)',
      'Human Health & Disease, Biotechnology Principles & Ecology',
    ],
    jeeMainExtras: [],
    jeeAdvExtras: [],
    neetExtras: [
      'High-volume NCERT line-by-line factual recall & morphology drills',
    ],
    iatExtras: [
      'Equal 25% weightage (15 Qs): conceptual physiology, genetics & experimental reasoning',
    ],
    notAskedDeleted: [
      'Biology is not tested in JEE Main or JEE Advanced (retained specifically for IAT)',
    ],
  },
};

/**
 * Sequential weekly chapter units per subject covering up to 22 weeks (5+ months).
 * Week 1-2 chapters stay aligned with the detailed Demo Plan, and Weeks 3-N continue seamlessly.
 */
export const FULL_DURATION_CHAPTER_SEQUENCE: Record<SubjectKey, string[]> = {
  physics: [
    'Vectors, Units & 1D/2D Kinematics',
    'Laws of Motion, Friction & Circular Motion',
    'Work, Energy, Power & Center of Mass',
    'Rotational Dynamics & Moment of Inertia',
    'Gravitation & Orbital Mechanics',
    'Mechanical Properties of Solids & Fluids',
    'Thermal Physics, KTG & First Law of Thermo',
    'Carnot Cycle, Second Law & Calorimetry',
    'Simple Harmonic Motion & Mechanical Waves',
    'Electrostatics, Gauss Law & Capacitors',
    'Current Electricity, Circuits & RC Networks',
    'Moving Charges, Magnetism & EMI',
    'Alternating Current & Electromagnetic Waves',
    'Ray Optics, Prisms & Optical Instruments',
    'Wave Optics (Interference & Diffraction)',
    'Dual Nature, Photoelectric Effect & Atoms',
    'Nuclei, Semiconductors & Logic Revision',
    'Mechanics & Electrodynamics Cumulative PYQs',
    'Optics + Modern Physics Mixed Problem Sprint',
    'Full-Syllabus Experimental & Graph Audits',
  ],
  chemistry: [
    'Mole Concept, Stoichiometry & Redox',
    'Atomic Structure & Periodic Trends',
    'Chemical Bonding, VSEPR & MOT',
    'Chemical Thermodynamics & Thermochemistry',
    'Chemical & Ionic Equilibrium',
    'GOC: Inductive, Resonance & Isomerism',
    'Hydrocarbons (Alkanes, Alkenes, Alkynes)',
    'Solutions, Colligative Props & Electrochemistry',
    'Chemical Kinetics & Rate Equations',
    'Haloalkanes, Haloarenes & Reaction Mechanisms',
    'Alcohols, Phenols & Ethers',
    'Aldehydes, Ketones & Carboxylic Acids',
    'Amines, Diazonium Salts & Biomolecules',
    'd- & f-Block Elements & Coordination Chemistry',
    'p-Block Trends & Qualitative Salt Analysis',
    'Physical Chemistry Numerical Consolidation',
    'Named Organic Reactions & Reagent Flowcharts',
    'Inorganic NCERT Tables & Exceptions Audit',
    'Mixed Organic Deduction & Physical PYQs',
    'Full-Syllabus Chemistry Rapid Recall Sprint',
  ],
  maths: [
    'Sets, Relations, Functions & Inequalities',
    'Quadratic Equations & Complex Numbers',
    'Sequences, Series & Binomial Theorem',
    'Permutations, Combinations & Probability Intro',
    'Matrices & Determinants (System of Eqs)',
    'Trigonometric Ratios, Identities & Equations',
    'Straight Lines & Pair of Straight Lines',
    'Circles, Tangents & Parabola',
    'Ellipse & Hyperbola Core Properties',
    'Limits, Continuity & Differentiability',
    'Methods of Differentiation & AOD (Tangents/Maxima)',
    'Indefinite & Definite Integration',
    'Area Under Curves & Differential Equations',
    'Vectors Algebra (Dot, Cross & Projections)',
    '3D Geometry (Lines, Shortest Distance, Planes)',
    'Statistics, Variance & Conditional Probability',
    'Linear Inequalities & Linear Programming (IAT)',
    'Calculus + Coordinate Geometry Mixed Drills',
    'Algebra & Vectors PYQ Speed Consolidation',
    'Full-Syllabus Maths Multi-Concept Mock Sets',
  ],
  biology: [
    'Biological Classification & Viruses/Monera',
    'Plant & Animal Kingdom Core Features',
    'Cell Structure, Organelles & Cell Cycle',
    'Biomolecules, Enzymes & Metabolic Pathways',
    'Plant Morphology & Anatomy Fundamentals',
    'Photosynthesis in Higher Plants',
    'Cellular Respiration & Plant Growth Regulators',
    'Breathing, Body Fluids & Circulation',
    'Excretory Products & Locomotion/Movement',
    'Neural Control & Chemical Coordination',
    'Human Reproduction & Reproductive Health',
    'Principles of Inheritance (Mendelian Genetics)',
    'Molecular Basis of Inheritance (DNA/RNA)',
    'Evolution & Origin of Life Mechanisms',
    'Human Health, Immunity & Microbes',
    'Biotechnology Principles, PCR & Applications',
    'Organisms, Populations & Ecosystem Dynamics',
    'Biodiversity Conservation & NCERT Diagrams',
    'Genetics + Physiology Conceptual IAT Drills',
    'Full NCERT Bio High-Yield Experimental Revision',
  ],
};
