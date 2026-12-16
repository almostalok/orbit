import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_WEIGHTS,
  computeScoreBreakdown,
  filterAndSortStudents,
  resolveWeights,
} from '../shared/scoring.js';
import { parseStudentsCsv } from '../server/csv.js';
import type { ScoredStudent, StudentRecord } from '../shared/types.js';

function makeStudent(overrides: Partial<StudentRecord> = {}): StudentRecord {
  return {
    id: 'test-1',
    rollNumber: 'CS24B001',
    fullName: 'Test Student',
    email: 'test@campus.edu',
    department: 'CSE',
    batchYear: 2027,
    semester: 5,
    track: 'Full Stack',
    bio: '',
    placementStatus: 'Available',
    isSample: false,
    githubUsername: 'dev1',
    githubRepos: 20,
    githubCommits90d: 200,
    githubStars: 60,
    githubFollowers: 50,
    githubTopLanguages: ['TypeScript', 'Python'],
    leetcodeUsername: 'lc1',
    leetcodeSolved: 300,
    leetcodeEasy: 100,
    leetcodeMedium: 150,
    leetcodeHard: 50,
    leetcodeContestRating: 1700,
    codeforcesHandle: 'cf1',
    codeforcesRating: 1500,
    codeforcesMaxRating: 1550,
    codechefHandle: '',
    codechefRating: 0,
    hackerrankHandle: '',
    hackerrankBadges: 4,
    kaggleHandle: '',
    kaggleTier: '',
    cgpa: 9.0,
    sgpaLatest: 9.2,
    attendancePct: 92,
    creditsCompleted: 100,
    backlogs: 0,
    avgTestScore: 88,
    aptitudeScore: 86,
    coreCsScore: 90,
    extracurricularPoints: 75,
    hackathonsCount: 3,
    publicationsCount: 1,
    clubRoles: ['Coding Lead'],
    instagramHandle: 'test.ig',
    instagramFollowers: 5000,
    linkedinUrl: '',
    linkedinFollowers: 2000,
    xHandle: '',
    xFollowers: 1000,
    youtubeHandle: '',
    youtubeSubscribers: 0,
    totalSocialFollowers: 8000,
    lastSyncedAt: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

test('computeScoreBreakdown produces bounded indices and penalizes backlogs', () => {
  const clean = makeStudent({ backlogs: 0 });
  const withBacklog = makeStudent({ backlogs: 2 });

  const cleanScore = computeScoreBreakdown(clean, DEFAULT_WEIGHTS);
  const backlogScore = computeScoreBreakdown(withBacklog, DEFAULT_WEIGHTS);

  assert.ok(cleanScore.compositeScore > 0 && cleanScore.compositeScore <= 100);
  assert.ok(cleanScore.academicsIndex > backlogScore.academicsIndex);
  assert.ok(cleanScore.socialIndex > 50);
});

test('filterAndSortStudents filters across coding, academics, extracurricular, and Instagram reach', () => {
  const s1: ScoredStudent = {
    ...makeStudent({
      id: 's1',
      rollNumber: 'CS23B001',
      department: 'CSE',
      cgpa: 9.4,
      leetcodeSolved: 500,
      instagramFollowers: 12000,
      totalSocialFollowers: 16000,
      githubTopLanguages: ['Rust', 'Go'],
    }),
    scores: computeScoreBreakdown(makeStudent(), resolveWeights('balanced', DEFAULT_WEIGHTS)),
    growthDelta: 4.5,
    rank: 1,
    shortlistIds: ['sl-1'],
  };

  const s2: ScoredStudent = {
    ...makeStudent({
      id: 's2',
      rollNumber: 'EC23B002',
      department: 'ECE',
      cgpa: 7.8,
      backlogs: 1,
      leetcodeSolved: 120,
      instagramFollowers: 800,
      totalSocialFollowers: 1500,
      githubTopLanguages: ['Python'],
      isSample: true,
    }),
    scores: computeScoreBreakdown(makeStudent({ cgpa: 7.8 }), DEFAULT_WEIGHTS),
    growthDelta: 1.2,
    rank: 2,
    shortlistIds: [],
  };

  const highSocial = filterAndSortStudents([s1, s2], { minInstagramFollowers: 10000 });
  assert.equal(highSocial.length, 1);
  assert.equal(highSocial[0].id, 's1');

  const zeroBacklogs = filterAndSortStudents([s1, s2], { zeroBacklogsOnly: true });
  assert.equal(zeroBacklogs.length, 1);
  assert.equal(zeroBacklogs[0].id, 's1');

  const rustOnly = filterAndSortStudents([s1, s2], { language: 'Rust' });
  assert.equal(rustOnly.length, 1);
  assert.equal(rustOnly[0].id, 's1');

  const sampleOnly = filterAndSortStudents([s1, s2], { dataSource: 'sample' });
  assert.equal(sampleOnly.length, 1);
  assert.equal(sampleOnly[0].id, 's2');
});

test('parseStudentsCsv parses valid CSV rows and flags missing required fields', () => {
  const csv = [
    'rollNumber,fullName,department,batchYear,cgpa,githubTopLanguages,instagramFollowers',
    'CS24B055,"Neha, Rao",CSE,2027,9.12,TypeScript;Rust,4500',
    ',Missing Roll,ECE,2027,8.0,Python,100',
  ].join('\n');

  const parsed = parseStudentsCsv(csv);
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.errors.length, 1);
  assert.equal(parsed.records[0].fullName, 'Neha, Rao');
  assert.deepEqual(parsed.records[0].githubTopLanguages, ['TypeScript', 'Rust']);
  assert.equal(parsed.records[0].instagramFollowers, 4500);
});
