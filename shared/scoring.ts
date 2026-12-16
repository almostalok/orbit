import type {
  LeaderboardFilters,
  ScoreBreakdown,
  ScoredStudent,
  ScoringWeights,
  StudentRecord,
  TalentLensId,
  TalentLensPreset,
} from './types.js';

export const DEFAULT_WEIGHTS: ScoringWeights = {
  academics: 25,
  coding: 35,
  tests: 15,
  extracurricular: 15,
  social: 10,
};

export const TALENT_LENSES: TalentLensPreset[] = [
  {
    id: 'balanced',
    label: 'Balanced College Index',
    description: 'Institution default weighting academics, coding output, assessments, activities, and social reach.',
    weights: { academics: 25, coding: 35, tests: 15, extracurricular: 15, social: 10 },
  },
  {
    id: 'coding',
    label: 'Engineering & Problem Solving',
    description: 'Prioritizes GitHub activity, LeetCode depth, Codeforces ratings, and core CS assessments.',
    weights: { academics: 15, coding: 55, tests: 15, extracurricular: 10, social: 5 },
  },
  {
    id: 'academics',
    label: 'Academic & Research Honors',
    description: 'Highlights GPA consistency, test percentiles, publications, and low-backlog records.',
    weights: { academics: 45, coding: 15, tests: 25, extracurricular: 12, social: 3 },
  },
  {
    id: 'campus_reach',
    label: 'Campus Leaders & Reach',
    description: 'Surfaces club organizers, hackathon leads, and verified Instagram, LinkedIn, X, and YouTube audiences.',
    weights: { academics: 15, coding: 15, tests: 10, extracurricular: 35, social: 25 },
  },
];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Normalizes any positive weight tuple so the weights sum to 100.
 */
export function normalizeWeights(weights: ScoringWeights): ScoringWeights {
  const sum =
    Math.max(0, weights.academics) +
    Math.max(0, weights.coding) +
    Math.max(0, weights.tests) +
    Math.max(0, weights.extracurricular) +
    Math.max(0, weights.social);

  if (sum <= 0) {
    return { ...DEFAULT_WEIGHTS };
  }

  return {
    academics: (Math.max(0, weights.academics) / sum) * 100,
    coding: (Math.max(0, weights.coding) / sum) * 100,
    tests: (Math.max(0, weights.tests) / sum) * 100,
    extracurricular: (Math.max(0, weights.extracurricular) / sum) * 100,
    social: (Math.max(0, weights.social) / sum) * 100,
  };
}

/**
 * Resolves active weights from a selected lens preset or institution custom weights.
 */
export function resolveWeights(lens: TalentLensId | undefined, customWeights: ScoringWeights): ScoringWeights {
  if (!lens || lens === 'custom') {
    return normalizeWeights(customWeights);
  }
  const preset = TALENT_LENSES.find((item) => item.id === lens);
  return normalizeWeights(preset ? preset.weights : customWeights);
}

/**
 * Computes transparent 0-100 domain sub-indices and the weighted composite score.
 */
export function computeScoreBreakdown(student: StudentRecord, rawWeights: ScoringWeights): ScoreBreakdown {
  const weights = normalizeWeights(rawWeights);

  const backlogPenalty = Math.min(student.backlogs * 8, 30);
  const academicsRaw =
    (clamp(student.cgpa, 0, 10) / 10) * 75 +
    (clamp(student.attendancePct, 0, 100) / 100) * 15 +
    (clamp(student.sgpaLatest, 0, 10) / 10) * 10 -
    backlogPenalty;
  const academicsIndex = roundOne(clamp(academicsRaw, 0, 100));

  const githubPart =
    Math.min(student.githubCommits90d / 350, 1) * 28 +
    Math.min(student.githubStars / 120, 1) * 12 +
    Math.min(student.githubRepos / 35, 1) * 5;
  const leetcodePart =
    Math.min(student.leetcodeSolved / 600, 1) * 25 +
    Math.min(student.leetcodeHard / 100, 1) * 10 +
    Math.min(Math.max(student.leetcodeContestRating - 1200, 0) / 800, 1) * 5;
  const competitivePart =
    Math.min(Math.max(student.codeforcesRating - 800, 0) / 1100, 1) * 10 +
    Math.min(student.hackerrankBadges / 8, 1) * 5;
  const codingIndex = roundOne(clamp(githubPart + leetcodePart + competitivePart, 0, 100));

  const testsRaw =
    clamp(student.avgTestScore, 0, 100) * 0.5 +
    clamp(student.coreCsScore, 0, 100) * 0.3 +
    clamp(student.aptitudeScore, 0, 100) * 0.2;
  const testsIndex = roundOne(clamp(testsRaw, 0, 100));

  const extracurricularRaw =
    Math.min(student.extracurricularPoints / 120, 1) * 65 +
    Math.min(student.hackathonsCount / 6, 1) * 20 +
    Math.min(student.publicationsCount / 3, 1) * 15;
  const extracurricularIndex = roundOne(clamp(extracurricularRaw, 0, 100));

  const totalSocial =
    Math.max(0, student.instagramFollowers) +
    Math.max(0, student.linkedinFollowers) +
    Math.max(0, student.xFollowers) +
    Math.max(0, student.youtubeSubscribers);
  const socialIndex =
    totalSocial <= 0
      ? 0
      : roundOne(clamp((Math.log10(totalSocial + 1) / Math.log10(50001)) * 100, 0, 100));

  const compositeScore = roundOne(
    (academicsIndex * weights.academics +
      codingIndex * weights.coding +
      testsIndex * weights.tests +
      extracurricularIndex * weights.extracurricular +
      socialIndex * weights.social) /
      100,
  );

  return {
    academicsIndex,
    codingIndex,
    testsIndex,
    extracurricularIndex,
    socialIndex,
    compositeScore,
  };
}

/**
 * Applies multi-facet talent filters and sorts students consistently across server and client.
 */
export function filterAndSortStudents(
  students: ScoredStudent[],
  filters: LeaderboardFilters,
): ScoredStudent[] {
  const search = filters.search?.trim().toLowerCase() ?? '';
  const department = filters.department && filters.department !== 'all' ? filters.department : null;
  const batchYear =
    filters.batchYear && filters.batchYear !== 'all' ? Number(filters.batchYear) : null;
  const placementStatus =
    filters.placementStatus && filters.placementStatus !== 'all' ? filters.placementStatus : null;
  const track = filters.track && filters.track !== 'all' ? filters.track : null;
  const language = filters.language && filters.language !== 'all' ? filters.language.toLowerCase() : null;
  const shortlistId = filters.shortlistId && filters.shortlistId !== 'all' ? filters.shortlistId : null;

  const filtered = students.filter((s) => {
    if (filters.dataSource === 'real' && s.isSample) return false;
    if (filters.dataSource === 'sample' && !s.isSample) return false;
    if (department && s.department !== department) return false;
    if (batchYear && s.batchYear !== batchYear) return false;
    if (placementStatus && s.placementStatus !== placementStatus) return false;
    if (track && s.track !== track) return false;
    if (shortlistId && !s.shortlistIds.includes(shortlistId)) return false;
    if (filters.zeroBacklogsOnly && s.backlogs > 0) return false;

    if (typeof filters.minCgpa === 'number' && s.cgpa < filters.minCgpa) return false;
    if (typeof filters.minTestAvg === 'number' && s.avgTestScore < filters.minTestAvg) return false;
    if (typeof filters.minLeetcode === 'number' && s.leetcodeSolved < filters.minLeetcode) return false;
    if (typeof filters.minGithubCommits === 'number' && s.githubCommits90d < filters.minGithubCommits)
      return false;
    if (typeof filters.minCodeforces === 'number' && s.codeforcesRating < filters.minCodeforces)
      return false;
    if (
      typeof filters.minExtracurricular === 'number' &&
      s.extracurricularPoints < filters.minExtracurricular
    )
      return false;
    if (
      typeof filters.minInstagramFollowers === 'number' &&
      s.instagramFollowers < filters.minInstagramFollowers
    )
      return false;
    if (typeof filters.minTotalSocial === 'number' && s.totalSocialFollowers < filters.minTotalSocial)
      return false;

    if (language) {
      const langs = s.githubTopLanguages.map((l) => l.toLowerCase());
      if (!langs.includes(language)) return false;
    }

    if (search) {
      const haystack = [
        s.fullName,
        s.rollNumber,
        s.department,
        s.track,
        s.githubUsername,
        s.leetcodeUsername,
        s.codeforcesHandle,
        s.instagramHandle,
        s.xHandle,
        ...s.githubTopLanguages,
        ...s.clubRoles,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    return true;
  });

  const sortBy = filters.sortBy ?? 'composite';
  const dir = filters.sortDir === 'asc' ? 1 : -1;

  const getValue = (item: ScoredStudent): number => {
    switch (sortBy) {
      case 'growthDelta':
        return item.growthDelta;
      case 'cgpa':
        return item.cgpa;
      case 'avgTestScore':
        return item.avgTestScore;
      case 'leetcodeSolved':
        return item.leetcodeSolved;
      case 'githubCommits90d':
        return item.githubCommits90d;
      case 'codeforcesRating':
        return item.codeforcesRating;
      case 'extracurricularPoints':
        return item.extracurricularPoints;
      case 'instagramFollowers':
        return item.instagramFollowers;
      case 'totalSocialFollowers':
        return item.totalSocialFollowers;
      case 'composite':
      default:
        return item.scores.compositeScore;
    }
  };

  return [...filtered].sort((a, b) => {
    const diff = getValue(a) - getValue(b);
    if (diff !== 0) return diff * dir;
    return a.rollNumber.localeCompare(b.rollNumber);
  });
}
