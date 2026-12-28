/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { RoadmapFeatureConfig } from './types';

export const MANDATORY_DISCLAIMER_TEXT =
  'HEURISTIC STUDY SUGGESTION ONLY — NO GUARANTEE & SOLE STUDENT RESPONSIBILITY: This roadmap is solely a rule-based, heuristic study planning suggestion generated from your self-reported inputs. These suggestions are not final, authoritative, or a substitute for your own judgment, and they do not predict scores, ranks, cut-offs, or guarantee selection or admission into any IISER, NISER, IIT, or medical institution. Every preparation decision and every examination outcome — whether favourable or unfavourable — belongs strictly and solely to the student. NSICGP, IATX Edge, and the Anand IISERwallah Team provide this tool strictly as an informational study planning aid and assume zero responsibility or liability for any academic, counselling, or examination outcome arising from following or relying upon these suggestions. Verify all official 2027 dates and syllabi directly from official conducting authorities.';

export const DEFAULT_ROADMAP_FEATURE_CONFIG: RoadmapFeatureConfig = {
  enabled: false,
  seasonLabel: '2027',
  contentVersionLabel: 'Content v1 · Draft checked 28 Dec 2026',
  examDates: {
    iatDate: '2027-06-06',
    iatSyllabusPending: true,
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
  studyOnceAll: string[]; // Common to IAT, JEE Main, NEET
  jeeMainExtras: string[];
  jeeAdvExtras: string[];
  neetExtras: string[];
  iatExtras: string[];
  notAskedDeleted: string[];
}

export const SYLLABUS_CATALOG: Record<'physics' | 'chemistry' | 'maths' | 'biology', SubjectSyllabusCatalog> = {
  physics: {
    studyOnceAll: [
      'Kinematics, Laws of Motion, Work, Energy & Power, Rotational Motion, Gravitation',
      'Mechanical Properties of Solids & Fluids, Thermal Properties, Thermodynamics, Kinetic Theory',
      'Oscillations & Waves, Electrostatics, Current Electricity, Magnetism & Matter',
      'Electromagnetic Induction & AC, EM Waves, Optics (Ray & Wave), Dual Nature, Atoms & Nuclei, Semiconductors',
    ],
    jeeMainExtras: [
      'Errors in measurement & Vernier/Screw Gauge practical data',
      'Relative velocity in 2D & practical-based experimental skills',
      'Numerical answer practice & calculation speed',
    ],
    jeeAdvExtras: [
      'Doppler effect & damped/forced oscillations',
      'Black-body radiation laws, Wien displacement & Stefan-Boltzmann',
      'RC, LR, LC circuits on DC & rigid-body rolling/collisions',
    ],
    neetExtras: [
      'High-volume direct formula recall & dimensional analysis checks',
    ],
    iatExtras: [
      'Conceptual reasoning & multi-subject analytical applications',
    ],
    notAskedDeleted: [
      'Communication Systems (removed from JEE Main since 2024)',
      'Diodes & logic gates can wait until after JEE Main if focusing on Advanced',
    ],
  },
  chemistry: {
    studyOnceAll: [
      'Mole Concept, Atomic Structure, Periodicity, Chemical Bonding, Thermodynamics, Equilibrium, Redox',
      'Organic Basics, Purification & Analysis, Hydrocarbons, Haloalkanes, Alcohols, Carbonyls, Amines',
      'Solutions, Electrochemistry, Kinetics, d- & f-block, Coordination Compounds, Biomolecules',
    ],
    jeeMainExtras: [
      'p-block group trends (groups 13 to 18) & salt analysis basics',
      'Principles of practical chemistry & titration indicators',
    ],
    jeeAdvExtras: [
      'Solid State, Surface Chemistry, States of Matter (detailed gas laws)',
      'Hydrogen & s-block elements (alkali & alkaline earth metals)',
      'Metallurgy (isolation of metals), Polymers, Chemistry in Everyday Life',
    ],
    neetExtras: [
      'Direct NCERT factual lines in Biomolecules & coordination nomenclature',
    ],
    iatExtras: [
      'Mechanism-based organic deduction & physical chemistry multi-step reasoning',
    ],
    notAskedDeleted: [
      'Solid state, surface chemistry, polymers, hydrogen (out of JEE Main & IAT list)',
      'Environmental chemistry & everyday life (removed from JEE Main syllabus)',
    ],
  },
  maths: {
    studyOnceAll: [
      'Sets, Relations & Functions, Trigonometric & Inverse Trig Functions',
      'Complex Numbers & Quadratics, Sequences & Series, Permutations & Combinations, Binomial Theorem',
      'Matrices & Determinants, Straight Lines & Conic Sections',
      'Limits, Derivatives, Applications of Derivatives, Integrals & Differential Equations',
      'Vectors, 3D Geometry (Lines), Statistics & Probability',
    ],
    jeeMainExtras: [
      'Intense problem volume & numerical-answer value calculations',
    ],
    jeeAdvExtras: [
      'Scalar & vector triple products',
      'Rolle’s Theorem & Lagrange’s Mean Value Theorem applications',
      'Definite integral as limit of sums, tangents & normals to conics',
    ],
    neetExtras: [],
    iatExtras: [
      'Equation of a plane in 3D & Linear Inequalities',
      'Linear Programming (LPP fundamentals)',
    ],
    notAskedDeleted: [
      'Mathematical Induction (removed from JEE Main & JEE Adv lists)',
      'Mathematical Reasoning / Logic (removed from JEE Main syllabus)',
    ],
  },
  biology: {
    studyOnceAll: [
      'Diversity in the Living World (Biological Classification, Kingdoms)',
      'Structural Organisation in Plants and Animals (Morphology & Anatomy)',
      'Cell Structure, Biomolecules, Cell Division (Mitosis & Meiosis)',
      'Plant Physiology (Photosynthesis, Respiration, Plant Growth)',
      'Human Physiology (Breathing, Circulation, Excretion, Neural & Chemical Coordination)',
      'Reproduction, Genetics & Evolution (Molecular Basis of Inheritance)',
      'Human Health & Disease, Microbes in Human Welfare, Biotechnology & Ecology',
    ],
    jeeMainExtras: [],
    jeeAdvExtras: [],
    neetExtras: [
      'Extremely high volume: 90 answered questions & 360 of 720 marks',
      'Strict NCERT line-by-line memorization & morphological terminology',
    ],
    iatExtras: [
      '15 questions (25% equal weightage), concept application & experimental reasoning',
    ],
    notAskedDeleted: [
      'Biology is not tested in JEE Main or JEE Advanced',
    ],
  },
};
