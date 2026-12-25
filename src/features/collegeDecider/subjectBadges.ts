import { DEFAULT_TAG_MATRIX, TAG_LABELS } from './programs';
import type { ModeAAnswers, PremiumDeciderContent, TagKey } from './types';

export type SubjectBadgeTone = 'primary' | 'secondary';

export interface SubjectBadge {
  key: TagKey;
  code: string;
  label: string;
  tone: SubjectBadgeTone; // primary = navy blue, secondary = deep yellow
}

export interface PriorityLegend {
  primary: { key: TagKey; code: string; label: string } | null;
  secondary: { key: TagKey; code: string; label: string } | null;
}

export const SUBJECT_BADGE_CODES: Record<TagKey, string> = {
  bio: 'biol',
  che: 'chem',
  phy: 'phys',
  mat: 'math',
  env: 'earths',
  cs: 'code',
  eng: 'engg',
  eco: 'econ',
};

const VALID_TAG_KEYS = new Set<TagKey>(['bio', 'che', 'phy', 'mat', 'env', 'cs', 'eng', 'eco']);

export function getSubjectBadgeCode(key: TagKey): string {
  return SUBJECT_BADGE_CODES[key] ?? key.slice(0, 4).toLowerCase();
}

export function getSubjectFullLabel(key: TagKey): string {
  return TAG_LABELS.find((t) => t.key === key)?.label ?? key;
}

export function resolveStudentPriorityTags(modeA: ModeAAnswers): {
  primary: TagKey | null;
  secondary: TagKey | null;
} {
  const primary = VALID_TAG_KEYS.has(modeA.primarySubject as TagKey)
    ? (modeA.primarySubject as TagKey)
    : null;
  const rawSecondary = Array.isArray(modeA.secondarySubjects)
    ? modeA.secondarySubjects.find((s) => VALID_TAG_KEYS.has(s) && s !== primary)
    : undefined;
  return {
    primary,
    secondary: rawSecondary ?? null,
  };
}

export function getExplicitStrengthScore(
  content: PremiumDeciderContent | null | undefined,
  programId: number,
  tag: TagKey
): number | null {
  const raw = content?.counselling?.subjectStrengthNudge?.scores?.[programId]?.[tag];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(5, Math.round(raw)));
}

export function isProgramStrongInSubject(
  content: PremiumDeciderContent | null | undefined,
  programId: number,
  tag: TagKey
): boolean {
  const explicit = getExplicitStrengthScore(content, programId, tag);
  if (explicit !== null) return explicit >= 4;
  const tagVal =
    content?.tagMatrix?.[programId]?.[tag] ??
    DEFAULT_TAG_MATRIX[programId]?.[tag] ??
    0;
  return tagVal >= 3;
}

export function getRowSubjectBadges(
  programIds: number[],
  eligibleMaths: boolean,
  modeA: ModeAAnswers,
  content: PremiumDeciderContent | null | undefined
): SubjectBadge[] {
  if (!eligibleMaths) return [];
  const { primary, secondary } = resolveStudentPriorityTags(modeA);
  const badges: SubjectBadge[] = [];

  if (primary && programIds.some((pid) => isProgramStrongInSubject(content, pid, primary))) {
    badges.push({
      key: primary,
      code: getSubjectBadgeCode(primary),
      label: getSubjectFullLabel(primary),
      tone: 'primary',
    });
  }

  if (secondary && programIds.some((pid) => isProgramStrongInSubject(content, pid, secondary))) {
    badges.push({
      key: secondary,
      code: getSubjectBadgeCode(secondary),
      label: getSubjectFullLabel(secondary),
      tone: 'secondary',
    });
  }

  return badges;
}

export function buildPriorityLegend(modeA: ModeAAnswers): PriorityLegend {
  const { primary, secondary } = resolveStudentPriorityTags(modeA);
  return {
    primary: primary
      ? {
          key: primary,
          code: getSubjectBadgeCode(primary),
          label: getSubjectFullLabel(primary),
        }
      : null,
    secondary: secondary
      ? {
          key: secondary,
          code: getSubjectBadgeCode(secondary),
          label: getSubjectFullLabel(secondary),
        }
      : null,
  };
}
