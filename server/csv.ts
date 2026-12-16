import type { CreateStudentInput } from './db.js';
import type { PlacementStatus, ScoredStudent } from '../shared/types.js';

export const CSV_TEMPLATE_HEADERS = [
  'rollNumber',
  'fullName',
  'email',
  'department',
  'batchYear',
  'semester',
  'track',
  'placementStatus',
  'cgpa',
  'sgpaLatest',
  'attendancePct',
  'backlogs',
  'avgTestScore',
  'aptitudeScore',
  'coreCsScore',
  'githubUsername',
  'githubRepos',
  'githubCommits90d',
  'githubStars',
  'githubTopLanguages',
  'leetcodeUsername',
  'leetcodeSolved',
  'leetcodeHard',
  'leetcodeContestRating',
  'codeforcesHandle',
  'codeforcesRating',
  'extracurricularPoints',
  'hackathonsCount',
  'publicationsCount',
  'clubRoles',
  'instagramHandle',
  'instagramFollowers',
  'linkedinFollowers',
  'xFollowers',
  'youtubeSubscribers',
] as const;

export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export interface CsvParseResult {
  records: CreateStudentInput[];
  errors: string[];
}

export function parseStudentsCsv(csvText: string): CsvParseResult {
  const rawLines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (rawLines.length < 2) {
    return { records: [], errors: ['CSV must include a header row and at least one student row.'] };
  }

  const headers = parseCsvLine(rawLines[0]).map((h) => h.trim());
  const records: CreateStudentInput[] = [];
  const errors: string[] = [];

  const validStatuses = new Set<PlacementStatus>([
    'Available',
    'Shortlisted',
    'Placed',
    'Higher Studies',
  ]);

  for (let i = 1; i < rawLines.length; i++) {
    const values = parseCsvLine(rawLines[i]);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = values[idx] ?? '';
    });

    const rollNumber = row.rollNumber || row.roll_number || '';
    const fullName = row.fullName || row.full_name || row.name || '';
    if (!rollNumber || !fullName) {
      errors.push(`Row ${i + 1}: missing required rollNumber or fullName.`);
      continue;
    }

    const num = (key: string, fallback = 0): number => {
      const parsed = Number(row[key]);
      return Number.isFinite(parsed) ? parsed : fallback;
    };

    const splitList = (val: string | undefined): string[] =>
      val
        ? val
            .split(/[;|]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    const rawStatus = (row.placementStatus || 'Available') as PlacementStatus;
    const placementStatus = validStatuses.has(rawStatus) ? rawStatus : 'Available';

    records.push({
      rollNumber,
      fullName,
      email: row.email || `${rollNumber.toLowerCase()}@campus.edu`,
      department: row.department || 'CSE',
      batchYear: num('batchYear', 2027),
      semester: num('semester', 5),
      track: row.track || 'Full Stack',
      bio: row.bio || '',
      placementStatus,
      isSample: false,
      cgpa: num('cgpa', 0),
      sgpaLatest: num('sgpaLatest', num('cgpa', 0)),
      attendancePct: num('attendancePct', 85),
      backlogs: num('backlogs', 0),
      avgTestScore: num('avgTestScore', 0),
      aptitudeScore: num('aptitudeScore', 0),
      coreCsScore: num('coreCsScore', 0),
      githubUsername: row.githubUsername || '',
      githubRepos: num('githubRepos', 0),
      githubCommits90d: num('githubCommits90d', 0),
      githubStars: num('githubStars', 0),
      githubFollowers: num('githubFollowers', 0),
      githubTopLanguages: splitList(row.githubTopLanguages),
      leetcodeUsername: row.leetcodeUsername || '',
      leetcodeSolved: num('leetcodeSolved', 0),
      leetcodeEasy: num('leetcodeEasy', 0),
      leetcodeMedium: num('leetcodeMedium', 0),
      leetcodeHard: num('leetcodeHard', 0),
      leetcodeContestRating: num('leetcodeContestRating', 0),
      codeforcesHandle: row.codeforcesHandle || '',
      codeforcesRating: num('codeforcesRating', 0),
      codeforcesMaxRating: num('codeforcesMaxRating', num('codeforcesRating', 0)),
      extracurricularPoints: num('extracurricularPoints', 0),
      hackathonsCount: num('hackathonsCount', 0),
      publicationsCount: num('publicationsCount', 0),
      clubRoles: splitList(row.clubRoles),
      instagramHandle: row.instagramHandle || '',
      instagramFollowers: num('instagramFollowers', 0),
      linkedinUrl: row.linkedinUrl || '',
      linkedinFollowers: num('linkedinFollowers', 0),
      xHandle: row.xHandle || '',
      xFollowers: num('xFollowers', 0),
      youtubeHandle: row.youtubeHandle || '',
      youtubeSubscribers: num('youtubeSubscribers', 0),
    });
  }

  return { records, errors };
}

function escapeCsv(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeLeaderboardCsv(students: ScoredStudent[]): string {
  const header = [
    'Rank',
    'RollNumber',
    'FullName',
    'Department',
    'BatchYear',
    'PlacementStatus',
    'CompositeScore',
    'GrowthDelta',
    'CGPA',
    'AvgTestScore',
    'GitHubCommits90d',
    'LeetCodeSolved',
    'CodeforcesRating',
    'ExtracurricularPoints',
    'InstagramFollowers',
    'TotalSocialFollowers',
    'DataSource',
  ];

  const rows = students.map((s) =>
    [
      s.rank,
      s.rollNumber,
      s.fullName,
      s.department,
      s.batchYear,
      s.placementStatus,
      s.scores.compositeScore,
      s.growthDelta,
      s.cgpa,
      s.avgTestScore,
      s.githubCommits90d,
      s.leetcodeSolved,
      s.codeforcesRating,
      s.extracurricularPoints,
      s.instagramFollowers,
      s.totalSocialFollowers,
      s.isSample ? 'Sample' : 'Real',
    ]
      .map(escapeCsv)
      .join(','),
  );

  return [header.join(','), ...rows].join('\n');
}
