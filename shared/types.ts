export type PlacementStatus = 'Available' | 'Shortlisted' | 'Placed' | 'Higher Studies';

export type TalentLensId = 'balanced' | 'coding' | 'academics' | 'campus_reach' | 'custom';

export interface ScoringWeights {
  academics: number;
  coding: number;
  tests: number;
  extracurricular: number;
  social: number;
}

export interface TalentLensPreset {
  id: TalentLensId;
  label: string;
  description: string;
  weights: ScoringWeights;
}

export interface StudentRecord {
  id: string;
  rollNumber: string;
  fullName: string;
  email: string;
  department: string;
  batchYear: number;
  semester: number;
  track: string;
  bio: string;
  placementStatus: PlacementStatus;
  isSample: boolean;

  // Coding platforms
  githubUsername: string;
  githubRepos: number;
  githubCommits90d: number;
  githubStars: number;
  githubFollowers: number;
  githubTopLanguages: string[];

  leetcodeUsername: string;
  leetcodeSolved: number;
  leetcodeEasy: number;
  leetcodeMedium: number;
  leetcodeHard: number;
  leetcodeContestRating: number;

  codeforcesHandle: string;
  codeforcesRating: number;
  codeforcesMaxRating: number;

  codechefHandle: string;
  codechefRating: number;

  hackerrankHandle: string;
  hackerrankBadges: number;

  kaggleHandle: string;
  kaggleTier: string;

  // Academics & Tests
  cgpa: number;
  sgpaLatest: number;
  attendancePct: number;
  creditsCompleted: number;
  backlogs: number;
  avgTestScore: number;
  aptitudeScore: number;
  coreCsScore: number;

  // Extracurriculars
  extracurricularPoints: number;
  hackathonsCount: number;
  publicationsCount: number;
  clubRoles: string[];

  // Social Reach
  instagramHandle: string;
  instagramFollowers: number;
  linkedinUrl: string;
  linkedinFollowers: number;
  xHandle: string;
  xFollowers: number;
  youtubeHandle: string;
  youtubeSubscribers: number;
  totalSocialFollowers: number;

  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GrowthSnapshot {
  id: string;
  studentId: string;
  periodLabel: string;
  recordedAt: string;
  cgpa: number;
  testAvg: number;
  githubCommits: number;
  leetcodeSolved: number;
  codeforcesRating: number;
  extracurricularPoints: number;
  instagramFollowers: number;
  totalSocialFollowers: number;
  compositeScore: number;
}

export interface TestResult {
  id: string;
  studentId: string;
  testName: string;
  category: 'Academic Exam' | 'Coding Assessment' | 'Aptitude' | 'System Design';
  score: number;
  maxScore: number;
  percentile: number;
  takenOn: string;
}

export interface ExtracurricularActivity {
  id: string;
  studentId: string;
  title: string;
  category: 'Hackathon' | 'Club Leadership' | 'Research Paper' | 'Open Source' | 'Sports / Cultural' | 'Community';
  role: string;
  impactPoints: number;
  verified: boolean;
  activityDate: string;
  notes: string;
}

export interface SyncLog {
  id: string;
  studentId: string;
  platform: 'GitHub' | 'LeetCode' | 'Codeforces' | 'CSV Import' | 'Manual';
  status: 'success' | 'error';
  details: string;
  syncedAt: string;
}

export interface ScoreBreakdown {
  academicsIndex: number;
  codingIndex: number;
  testsIndex: number;
  extracurricularIndex: number;
  socialIndex: number;
  compositeScore: number;
}

export interface ScoredStudent extends StudentRecord {
  scores: ScoreBreakdown;
  growthDelta: number;
  rank: number;
  shortlistIds: string[];
}

export interface ShortlistSummary {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  memberIds: string[];
}

export type SortField =
  | 'composite'
  | 'growthDelta'
  | 'cgpa'
  | 'avgTestScore'
  | 'leetcodeSolved'
  | 'githubCommits90d'
  | 'codeforcesRating'
  | 'extracurricularPoints'
  | 'instagramFollowers'
  | 'totalSocialFollowers';

export interface LeaderboardFilters {
  search?: string;
  department?: string;
  batchYear?: number | 'all';
  placementStatus?: PlacementStatus | 'all';
  track?: string;
  language?: string;
  dataSource?: 'all' | 'real' | 'sample';
  shortlistId?: string;
  zeroBacklogsOnly?: boolean;
  minCgpa?: number;
  minTestAvg?: number;
  minLeetcode?: number;
  minGithubCommits?: number;
  minCodeforces?: number;
  minExtracurricular?: number;
  minInstagramFollowers?: number;
  minTotalSocial?: number;
  lens?: TalentLensId;
  sortBy?: SortField;
  sortDir?: 'asc' | 'desc';
}

export interface StudentDetailResponse {
  student: ScoredStudent;
  snapshots: GrowthSnapshot[];
  testResults: TestResult[];
  activities: ExtracurricularActivity[];
  syncLogs: SyncLog[];
}

export interface LeaderboardResponse {
  students: ScoredStudent[];
  totalCount: number;
  sampleCount: number;
  realCount: number;
  departments: string[];
  batchYears: number[];
  tracks: string[];
  languages: string[];
  activeWeights: ScoringWeights;
  activeLens: TalentLensId;
  shortlists: ShortlistSummary[];
}
