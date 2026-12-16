import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import {
  DEFAULT_WEIGHTS,
  computeScoreBreakdown,
  normalizeWeights,
  resolveWeights,
} from '../shared/scoring.js';
import type {
  ExtracurricularActivity,
  GrowthSnapshot,
  PlacementStatus,
  ScoredStudent,
  ScoringWeights,
  ShortlistSummary,
  StudentDetailResponse,
  StudentRecord,
  SyncLog,
  TalentLensId,
  TestResult,
} from '../shared/types.js';

export interface CreateStudentInput {
  rollNumber: string;
  fullName: string;
  email: string;
  department: string;
  batchYear: number;
  semester: number;
  track: string;
  bio?: string;
  placementStatus?: PlacementStatus;
  isSample?: boolean;
  githubUsername?: string;
  githubRepos?: number;
  githubCommits90d?: number;
  githubStars?: number;
  githubFollowers?: number;
  githubTopLanguages?: string[];
  leetcodeUsername?: string;
  leetcodeSolved?: number;
  leetcodeEasy?: number;
  leetcodeMedium?: number;
  leetcodeHard?: number;
  leetcodeContestRating?: number;
  codeforcesHandle?: string;
  codeforcesRating?: number;
  codeforcesMaxRating?: number;
  codechefHandle?: string;
  codechefRating?: number;
  hackerrankHandle?: string;
  hackerrankBadges?: number;
  kaggleHandle?: string;
  kaggleTier?: string;
  cgpa?: number;
  sgpaLatest?: number;
  attendancePct?: number;
  creditsCompleted?: number;
  backlogs?: number;
  avgTestScore?: number;
  aptitudeScore?: number;
  coreCsScore?: number;
  extracurricularPoints?: number;
  hackathonsCount?: number;
  publicationsCount?: number;
  clubRoles?: string[];
  instagramHandle?: string;
  instagramFollowers?: number;
  linkedinUrl?: string;
  linkedinFollowers?: number;
  xHandle?: string;
  xFollowers?: number;
  youtubeHandle?: string;
  youtubeSubscribers?: number;
}

type RawRow = Record<string, unknown>;

export class OrbitDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath = process.env.ORBIT_DB_PATH || './orbit.db') {
    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS scoring_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        academics REAL NOT NULL DEFAULT 25,
        coding REAL NOT NULL DEFAULT 35,
        tests REAL NOT NULL DEFAULT 15,
        extracurricular REAL NOT NULL DEFAULT 15,
        social REAL NOT NULL DEFAULT 10,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        roll_number TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        department TEXT NOT NULL,
        batch_year INTEGER NOT NULL,
        semester INTEGER NOT NULL,
        track TEXT NOT NULL,
        bio TEXT NOT NULL DEFAULT '',
        placement_status TEXT NOT NULL DEFAULT 'Available',
        is_sample INTEGER NOT NULL DEFAULT 0,

        github_username TEXT NOT NULL DEFAULT '',
        github_repos INTEGER NOT NULL DEFAULT 0,
        github_commits_90d INTEGER NOT NULL DEFAULT 0,
        github_stars INTEGER NOT NULL DEFAULT 0,
        github_followers INTEGER NOT NULL DEFAULT 0,
        github_top_languages TEXT NOT NULL DEFAULT '[]',

        leetcode_username TEXT NOT NULL DEFAULT '',
        leetcode_solved INTEGER NOT NULL DEFAULT 0,
        leetcode_easy INTEGER NOT NULL DEFAULT 0,
        leetcode_medium INTEGER NOT NULL DEFAULT 0,
        leetcode_hard INTEGER NOT NULL DEFAULT 0,
        leetcode_contest_rating INTEGER NOT NULL DEFAULT 0,

        codeforces_handle TEXT NOT NULL DEFAULT '',
        codeforces_rating INTEGER NOT NULL DEFAULT 0,
        codeforces_max_rating INTEGER NOT NULL DEFAULT 0,

        codechef_handle TEXT NOT NULL DEFAULT '',
        codechef_rating INTEGER NOT NULL DEFAULT 0,

        hackerrank_handle TEXT NOT NULL DEFAULT '',
        hackerrank_badges INTEGER NOT NULL DEFAULT 0,

        kaggle_handle TEXT NOT NULL DEFAULT '',
        kaggle_tier TEXT NOT NULL DEFAULT '',

        cgpa REAL NOT NULL DEFAULT 0,
        sgpa_latest REAL NOT NULL DEFAULT 0,
        attendance_pct REAL NOT NULL DEFAULT 0,
        credits_completed INTEGER NOT NULL DEFAULT 0,
        backlogs INTEGER NOT NULL DEFAULT 0,
        avg_test_score REAL NOT NULL DEFAULT 0,
        aptitude_score REAL NOT NULL DEFAULT 0,
        core_cs_score REAL NOT NULL DEFAULT 0,

        extracurricular_points INTEGER NOT NULL DEFAULT 0,
        hackathons_count INTEGER NOT NULL DEFAULT 0,
        publications_count INTEGER NOT NULL DEFAULT 0,
        club_roles TEXT NOT NULL DEFAULT '[]',

        instagram_handle TEXT NOT NULL DEFAULT '',
        instagram_followers INTEGER NOT NULL DEFAULT 0,
        linkedin_url TEXT NOT NULL DEFAULT '',
        linkedin_followers INTEGER NOT NULL DEFAULT 0,
        x_handle TEXT NOT NULL DEFAULT '',
        x_followers INTEGER NOT NULL DEFAULT 0,
        youtube_handle TEXT NOT NULL DEFAULT '',
        youtube_subscribers INTEGER NOT NULL DEFAULT 0,
        total_social_followers INTEGER NOT NULL DEFAULT 0,

        last_synced_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS growth_snapshots (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        period_label TEXT NOT NULL,
        recorded_at TEXT NOT NULL,
        cgpa REAL NOT NULL DEFAULT 0,
        test_avg REAL NOT NULL DEFAULT 0,
        github_commits INTEGER NOT NULL DEFAULT 0,
        leetcode_solved INTEGER NOT NULL DEFAULT 0,
        codeforces_rating INTEGER NOT NULL DEFAULT 0,
        extracurricular_points INTEGER NOT NULL DEFAULT 0,
        instagram_followers INTEGER NOT NULL DEFAULT 0,
        total_social_followers INTEGER NOT NULL DEFAULT 0,
        composite_score REAL NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS test_results (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        test_name TEXT NOT NULL,
        category TEXT NOT NULL,
        score REAL NOT NULL,
        max_score REAL NOT NULL,
        percentile REAL NOT NULL DEFAULT 0,
        taken_on TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS extracurricular_activities (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        role TEXT NOT NULL,
        impact_points INTEGER NOT NULL DEFAULT 10,
        verified INTEGER NOT NULL DEFAULT 1,
        activity_date TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT ''
      );

      CREATE TABLE IF NOT EXISTS sync_logs (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        platform TEXT NOT NULL,
        status TEXT NOT NULL,
        details TEXT NOT NULL,
        synced_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS shortlists (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        description TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS shortlist_members (
        shortlist_id TEXT NOT NULL REFERENCES shortlists(id) ON DELETE CASCADE,
        student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        added_at TEXT NOT NULL,
        PRIMARY KEY (shortlist_id, student_id)
      );
    `);

    const existingWeights = this.db.prepare('SELECT id FROM scoring_settings WHERE id = 1').get();
    if (!existingWeights) {
      this.db
        .prepare(
          `INSERT INTO scoring_settings (id, academics, coding, tests, extracurricular, social, updated_at)
           VALUES (1, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          DEFAULT_WEIGHTS.academics,
          DEFAULT_WEIGHTS.coding,
          DEFAULT_WEIGHTS.tests,
          DEFAULT_WEIGHTS.extracurricular,
          DEFAULT_WEIGHTS.social,
          new Date().toISOString(),
        );
    }
  }

  public getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as
      | { value: string }
      | undefined;
    return row ? row.value : null;
  }

  public setMeta(key: string, value: string): void {
    this.db
      .prepare(
        `INSERT INTO app_meta (key, value) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(key, value);
  }

  public getScoringWeights(): ScoringWeights {
    const row = this.db
      .prepare(
        'SELECT academics, coding, tests, extracurricular, social FROM scoring_settings WHERE id = 1',
      )
      .get() as
      | {
          academics: number;
          coding: number;
          tests: number;
          extracurricular: number;
          social: number;
        }
      | undefined;

    if (!row) return { ...DEFAULT_WEIGHTS };
    return {
      academics: row.academics,
      coding: row.coding,
      tests: row.tests,
      extracurricular: row.extracurricular,
      social: row.social,
    };
  }

  public updateScoringWeights(weights: ScoringWeights): ScoringWeights {
    const normalized = normalizeWeights(weights);
    this.db
      .prepare(
        `UPDATE scoring_settings
         SET academics = ?, coding = ?, tests = ?, extracurricular = ?, social = ?, updated_at = ?
         WHERE id = 1`,
      )
      .run(
        Math.round(normalized.academics * 10) / 10,
        Math.round(normalized.coding * 10) / 10,
        Math.round(normalized.tests * 10) / 10,
        Math.round(normalized.extracurricular * 10) / 10,
        Math.round(normalized.social * 10) / 10,
        new Date().toISOString(),
      );
    return this.getScoringWeights();
  }

  private mapStudentRow(row: RawRow): StudentRecord {
    const parseJsonArray = (val: unknown): string[] => {
      if (typeof val !== 'string') return [];
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    };

    const instagramFollowers = Number(row.instagram_followers ?? 0);
    const linkedinFollowers = Number(row.linkedin_followers ?? 0);
    const xFollowers = Number(row.x_followers ?? 0);
    const youtubeSubscribers = Number(row.youtube_subscribers ?? 0);

    return {
      id: String(row.id),
      rollNumber: String(row.roll_number),
      fullName: String(row.full_name),
      email: String(row.email),
      department: String(row.department),
      batchYear: Number(row.batch_year),
      semester: Number(row.semester),
      track: String(row.track),
      bio: String(row.bio ?? ''),
      placementStatus: String(row.placement_status) as PlacementStatus,
      isSample: Boolean(row.is_sample),

      githubUsername: String(row.github_username ?? ''),
      githubRepos: Number(row.github_repos ?? 0),
      githubCommits90d: Number(row.github_commits_90d ?? 0),
      githubStars: Number(row.github_stars ?? 0),
      githubFollowers: Number(row.github_followers ?? 0),
      githubTopLanguages: parseJsonArray(row.github_top_languages),

      leetcodeUsername: String(row.leetcode_username ?? ''),
      leetcodeSolved: Number(row.leetcode_solved ?? 0),
      leetcodeEasy: Number(row.leetcode_easy ?? 0),
      leetcodeMedium: Number(row.leetcode_medium ?? 0),
      leetcodeHard: Number(row.leetcode_hard ?? 0),
      leetcodeContestRating: Number(row.leetcode_contest_rating ?? 0),

      codeforcesHandle: String(row.codeforces_handle ?? ''),
      codeforcesRating: Number(row.codeforces_rating ?? 0),
      codeforcesMaxRating: Number(row.codeforces_max_rating ?? 0),

      codechefHandle: String(row.codechef_handle ?? ''),
      codechefRating: Number(row.codechef_rating ?? 0),

      hackerrankHandle: String(row.hackerrank_handle ?? ''),
      hackerrankBadges: Number(row.hackerrank_badges ?? 0),

      kaggleHandle: String(row.kaggle_handle ?? ''),
      kaggleTier: String(row.kaggle_tier ?? ''),

      cgpa: Number(row.cgpa ?? 0),
      sgpaLatest: Number(row.sgpa_latest ?? 0),
      attendancePct: Number(row.attendance_pct ?? 0),
      creditsCompleted: Number(row.credits_completed ?? 0),
      backlogs: Number(row.backlogs ?? 0),
      avgTestScore: Number(row.avg_test_score ?? 0),
      aptitudeScore: Number(row.aptitude_score ?? 0),
      coreCsScore: Number(row.core_cs_score ?? 0),

      extracurricularPoints: Number(row.extracurricular_points ?? 0),
      hackathonsCount: Number(row.hackathons_count ?? 0),
      publicationsCount: Number(row.publications_count ?? 0),
      clubRoles: parseJsonArray(row.club_roles),

      instagramHandle: String(row.instagram_handle ?? ''),
      instagramFollowers,
      linkedinUrl: String(row.linkedin_url ?? ''),
      linkedinFollowers,
      xHandle: String(row.x_handle ?? ''),
      xFollowers,
      youtubeHandle: String(row.youtube_handle ?? ''),
      youtubeSubscribers,
      totalSocialFollowers:
        Number(row.total_social_followers ?? 0) ||
        instagramFollowers + linkedinFollowers + xFollowers + youtubeSubscribers,

      lastSyncedAt: row.last_synced_at ? String(row.last_synced_at) : null,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  public getStudentByIdRaw(id: string): StudentRecord | null {
    const row = this.db.prepare('SELECT * FROM students WHERE id = ?').get(id) as RawRow | undefined;
    return row ? this.mapStudentRow(row) : null;
  }

  public listScoredStudents(lens?: TalentLensId): {
    students: ScoredStudent[];
    activeWeights: ScoringWeights;
  } {
    const customWeights = this.getScoringWeights();
    const activeWeights = resolveWeights(lens, customWeights);

    const rows = this.db.prepare('SELECT * FROM students').all() as RawRow[];
    const snapshotRows = this.db
      .prepare('SELECT student_id, composite_score, recorded_at FROM growth_snapshots ORDER BY recorded_at ASC')
      .all() as Array<{ student_id: string; composite_score: number; recorded_at: string }>;

    const memberRows = this.db
      .prepare('SELECT shortlist_id, student_id FROM shortlist_members')
      .all() as Array<{ shortlist_id: string; student_id: string }>;

    const snapshotsByStudent = new Map<string, Array<{ composite_score: number }>>();
    for (const s of snapshotRows) {
      const list = snapshotsByStudent.get(s.student_id) ?? [];
      list.push({ composite_score: Number(s.composite_score) });
      snapshotsByStudent.set(s.student_id, list);
    }

    const shortlistsByStudent = new Map<string, string[]>();
    for (const m of memberRows) {
      const list = shortlistsByStudent.get(m.student_id) ?? [];
      list.push(m.shortlist_id);
      shortlistsByStudent.set(m.student_id, list);
    }

    const scored: ScoredStudent[] = rows.map((row) => {
      const student = this.mapStudentRow(row);
      const scores = computeScoreBreakdown(student, activeWeights);
      const snaps = snapshotsByStudent.get(student.id) ?? [];
      let growthDelta = 0;
      if (snaps.length >= 2) {
        growthDelta =
          Math.round((scores.compositeScore - snaps[snaps.length - 2].composite_score) * 10) / 10;
      } else if (snaps.length === 1) {
        growthDelta = Math.round((scores.compositeScore - snaps[0].composite_score) * 10) / 10;
      }

      return {
        ...student,
        scores,
        growthDelta,
        rank: 0,
        shortlistIds: shortlistsByStudent.get(student.id) ?? [],
      };
    });

    // Assign global institution rank under active lens before downstream filtering
    const sortedByComposite = [...scored].sort((a, b) => {
      const diff = b.scores.compositeScore - a.scores.compositeScore;
      if (diff !== 0) return diff;
      return a.rollNumber.localeCompare(b.rollNumber);
    });
    sortedByComposite.forEach((item, index) => {
      item.rank = index + 1;
    });

    return { students: sortedByComposite, activeWeights };
  }

  public getStudentDetail(id: string, lens?: TalentLensId): StudentDetailResponse | null {
    const { students } = this.listScoredStudents(lens);
    const student = students.find((s) => s.id === id);
    if (!student) return null;

    const snapshots = (
      this.db
        .prepare('SELECT * FROM growth_snapshots WHERE student_id = ? ORDER BY recorded_at ASC')
        .all(id) as RawRow[]
    ).map((r) => ({
      id: String(r.id),
      studentId: String(r.student_id),
      periodLabel: String(r.period_label),
      recordedAt: String(r.recorded_at),
      cgpa: Number(r.cgpa),
      testAvg: Number(r.test_avg),
      githubCommits: Number(r.github_commits),
      leetcodeSolved: Number(r.leetcode_solved),
      codeforcesRating: Number(r.codeforces_rating),
      extracurricularPoints: Number(r.extracurricular_points),
      instagramFollowers: Number(r.instagram_followers),
      totalSocialFollowers: Number(r.total_social_followers),
      compositeScore: Number(r.composite_score),
    }));

    const testResults = (
      this.db
        .prepare('SELECT * FROM test_results WHERE student_id = ? ORDER BY taken_on DESC')
        .all(id) as RawRow[]
    ).map((r) => ({
      id: String(r.id),
      studentId: String(r.student_id),
      testName: String(r.test_name),
      category: String(r.category) as TestResult['category'],
      score: Number(r.score),
      maxScore: Number(r.max_score),
      percentile: Number(r.percentile),
      takenOn: String(r.taken_on),
    }));

    const activities = (
      this.db
        .prepare(
          'SELECT * FROM extracurricular_activities WHERE student_id = ? ORDER BY activity_date DESC',
        )
        .all(id) as RawRow[]
    ).map((r) => ({
      id: String(r.id),
      studentId: String(r.student_id),
      title: String(r.title),
      category: String(r.category) as ExtracurricularActivity['category'],
      role: String(r.role),
      impactPoints: Number(r.impact_points),
      verified: Boolean(r.verified),
      activityDate: String(r.activity_date),
      notes: String(r.notes ?? ''),
    }));

    const syncLogs = (
      this.db
        .prepare('SELECT * FROM sync_logs WHERE student_id = ? ORDER BY synced_at DESC LIMIT 20')
        .all(id) as RawRow[]
    ).map((r) => ({
      id: String(r.id),
      studentId: String(r.student_id),
      platform: String(r.platform) as SyncLog['platform'],
      status: String(r.status) as SyncLog['status'],
      details: String(r.details),
      syncedAt: String(r.synced_at),
    }));

    return {
      student,
      snapshots,
      testResults,
      activities,
      syncLogs,
    };
  }

  public createStudent(input: CreateStudentInput, explicitId?: string): StudentRecord {
    const id = explicitId ?? crypto.randomUUID();
    const now = new Date().toISOString();
    const ig = Number(input.instagramFollowers ?? 0);
    const li = Number(input.linkedinFollowers ?? 0);
    const xf = Number(input.xFollowers ?? 0);
    const yt = Number(input.youtubeSubscribers ?? 0);
    const totalSocial = ig + li + xf + yt;

    this.db
      .prepare(
        `INSERT INTO students (
          id, roll_number, full_name, email, department, batch_year, semester, track, bio,
          placement_status, is_sample,
          github_username, github_repos, github_commits_90d, github_stars, github_followers, github_top_languages,
          leetcode_username, leetcode_solved, leetcode_easy, leetcode_medium, leetcode_hard, leetcode_contest_rating,
          codeforces_handle, codeforces_rating, codeforces_max_rating,
          codechef_handle, codechef_rating,
          hackerrank_handle, hackerrank_badges,
          kaggle_handle, kaggle_tier,
          cgpa, sgpa_latest, attendance_pct, credits_completed, backlogs, avg_test_score, aptitude_score, core_cs_score,
          extracurricular_points, hackathons_count, publications_count, club_roles,
          instagram_handle, instagram_followers, linkedin_url, linkedin_followers,
          x_handle, x_followers, youtube_handle, youtube_subscribers, total_social_followers,
          last_synced_at, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          ?, ?,
          ?, ?,
          ?, ?,
          ?, ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?
        )`,
      )
      .run(
        id,
        input.rollNumber.trim().toUpperCase(),
        input.fullName.trim(),
        input.email.trim(),
        input.department.trim(),
        Number(input.batchYear),
        Number(input.semester),
        input.track.trim(),
        input.bio?.trim() ?? '',
        input.placementStatus ?? 'Available',
        input.isSample ? 1 : 0,
        input.githubUsername?.trim() ?? '',
        Number(input.githubRepos ?? 0),
        Number(input.githubCommits90d ?? 0),
        Number(input.githubStars ?? 0),
        Number(input.githubFollowers ?? 0),
        JSON.stringify(input.githubTopLanguages ?? []),
        input.leetcodeUsername?.trim() ?? '',
        Number(input.leetcodeSolved ?? 0),
        Number(input.leetcodeEasy ?? 0),
        Number(input.leetcodeMedium ?? 0),
        Number(input.leetcodeHard ?? 0),
        Number(input.leetcodeContestRating ?? 0),
        input.codeforcesHandle?.trim() ?? '',
        Number(input.codeforcesRating ?? 0),
        Number(input.codeforcesMaxRating ?? 0),
        input.codechefHandle?.trim() ?? '',
        Number(input.codechefRating ?? 0),
        input.hackerrankHandle?.trim() ?? '',
        Number(input.hackerrankBadges ?? 0),
        input.kaggleHandle?.trim() ?? '',
        input.kaggleTier?.trim() ?? '',
        Number(input.cgpa ?? 0),
        Number(input.sgpaLatest ?? input.cgpa ?? 0),
        Number(input.attendancePct ?? 85),
        Number(input.creditsCompleted ?? 0),
        Number(input.backlogs ?? 0),
        Number(input.avgTestScore ?? 0),
        Number(input.aptitudeScore ?? 0),
        Number(input.coreCsScore ?? 0),
        Number(input.extracurricularPoints ?? 0),
        Number(input.hackathonsCount ?? 0),
        Number(input.publicationsCount ?? 0),
        JSON.stringify(input.clubRoles ?? []),
        input.instagramHandle?.trim() ?? '',
        ig,
        input.linkedinUrl?.trim() ?? '',
        li,
        input.xHandle?.trim() ?? '',
        xf,
        input.youtubeHandle?.trim() ?? '',
        yt,
        totalSocial,
        null,
        now,
        now,
      );

    const created = this.getStudentByIdRaw(id)!;
    // Record initial baseline growth snapshot for new real students if no snapshots exist yet
    if (!input.isSample) {
      this.addGrowthSnapshot(id, {
        periodLabel: `Sem ${created.semester}`,
        recordedAt: now.slice(0, 10),
      });
    }
    return created;
  }

  public upsertStudentByRollNumber(input: CreateStudentInput): { student: StudentRecord; created: boolean } {
    const roll = input.rollNumber.trim().toUpperCase();
    const existing = this.db
      .prepare('SELECT id FROM students WHERE roll_number = ?')
      .get(roll) as { id: string } | undefined;

    if (!existing) {
      return { student: this.createStudent(input), created: true };
    }

    const updated = this.updateStudent(existing.id, input);
    return { student: updated!, created: false };
  }

  public updateStudent(id: string, patch: Partial<CreateStudentInput> & { lastSyncedAt?: string }): StudentRecord | null {
    const current = this.getStudentByIdRaw(id);
    if (!current) return null;

    const merged: StudentRecord = {
      ...current,
      ...patch,
      githubTopLanguages: patch.githubTopLanguages ?? current.githubTopLanguages,
      clubRoles: patch.clubRoles ?? current.clubRoles,
      lastSyncedAt: patch.lastSyncedAt !== undefined ? patch.lastSyncedAt : current.lastSyncedAt,
    };

    const totalSocial =
      Number(merged.instagramFollowers) +
      Number(merged.linkedinFollowers) +
      Number(merged.xFollowers) +
      Number(merged.youtubeSubscribers);

    const now = new Date().toISOString();

    this.db
      .prepare(
        `UPDATE students SET
          roll_number = ?, full_name = ?, email = ?, department = ?, batch_year = ?, semester = ?, track = ?, bio = ?,
          placement_status = ?, is_sample = ?,
          github_username = ?, github_repos = ?, github_commits_90d = ?, github_stars = ?, github_followers = ?, github_top_languages = ?,
          leetcode_username = ?, leetcode_solved = ?, leetcode_easy = ?, leetcode_medium = ?, leetcode_hard = ?, leetcode_contest_rating = ?,
          codeforces_handle = ?, codeforces_rating = ?, codeforces_max_rating = ?,
          codechef_handle = ?, codechef_rating = ?,
          hackerrank_handle = ?, hackerrank_badges = ?,
          kaggle_handle = ?, kaggle_tier = ?,
          cgpa = ?, sgpa_latest = ?, attendance_pct = ?, credits_completed = ?, backlogs = ?,
          avg_test_score = ?, aptitude_score = ?, core_cs_score = ?,
          extracurricular_points = ?, hackathons_count = ?, publications_count = ?, club_roles = ?,
          instagram_handle = ?, instagram_followers = ?, linkedin_url = ?, linkedin_followers = ?,
          x_handle = ?, x_followers = ?, youtube_handle = ?, youtube_subscribers = ?, total_social_followers = ?,
          last_synced_at = ?, updated_at = ?
        WHERE id = ?`,
      )
      .run(
        merged.rollNumber.trim().toUpperCase(),
        merged.fullName.trim(),
        merged.email.trim(),
        merged.department.trim(),
        Number(merged.batchYear),
        Number(merged.semester),
        merged.track.trim(),
        merged.bio,
        merged.placementStatus,
        merged.isSample ? 1 : 0,
        merged.githubUsername,
        Number(merged.githubRepos),
        Number(merged.githubCommits90d),
        Number(merged.githubStars),
        Number(merged.githubFollowers),
        JSON.stringify(merged.githubTopLanguages),
        merged.leetcodeUsername,
        Number(merged.leetcodeSolved),
        Number(merged.leetcodeEasy),
        Number(merged.leetcodeMedium),
        Number(merged.leetcodeHard),
        Number(merged.leetcodeContestRating),
        merged.codeforcesHandle,
        Number(merged.codeforcesRating),
        Number(merged.codeforcesMaxRating),
        merged.codechefHandle,
        Number(merged.codechefRating),
        merged.hackerrankHandle,
        Number(merged.hackerrankBadges),
        merged.kaggleHandle,
        merged.kaggleTier,
        Number(merged.cgpa),
        Number(merged.sgpaLatest),
        Number(merged.attendancePct),
        Number(merged.creditsCompleted),
        Number(merged.backlogs),
        Number(merged.avgTestScore),
        Number(merged.aptitudeScore),
        Number(merged.coreCsScore),
        Number(merged.extracurricularPoints),
        Number(merged.hackathonsCount),
        Number(merged.publicationsCount),
        JSON.stringify(merged.clubRoles),
        merged.instagramHandle,
        Number(merged.instagramFollowers),
        merged.linkedinUrl,
        Number(merged.linkedinFollowers),
        merged.xHandle,
        Number(merged.xFollowers),
        merged.youtubeHandle,
        Number(merged.youtubeSubscribers),
        totalSocial,
        merged.lastSyncedAt,
        now,
        id,
      );

    return this.getStudentByIdRaw(id);
  }

  public deleteStudent(id: string): boolean {
    const result = this.db.prepare('DELETE FROM students WHERE id = ?').run(id);
    return Number(result.changes) > 0;
  }

  public addGrowthSnapshot(
    studentId: string,
    opts?: { periodLabel?: string; recordedAt?: string; snapshotValues?: Partial<GrowthSnapshot> },
    explicitId?: string,
  ): GrowthSnapshot | null {
    const student = this.getStudentByIdRaw(studentId);
    if (!student) return null;

    const weights = this.getScoringWeights();
    const breakdown = computeScoreBreakdown(student, weights);
    const id = explicitId ?? crypto.randomUUID();
    const recordedAt = opts?.recordedAt ?? new Date().toISOString().slice(0, 10);
    const periodLabel = opts?.periodLabel ?? `Checkpoint ${recordedAt}`;

    const snap: GrowthSnapshot = {
      id,
      studentId,
      periodLabel,
      recordedAt,
      cgpa: opts?.snapshotValues?.cgpa ?? student.cgpa,
      testAvg: opts?.snapshotValues?.testAvg ?? student.avgTestScore,
      githubCommits: opts?.snapshotValues?.githubCommits ?? student.githubCommits90d,
      leetcodeSolved: opts?.snapshotValues?.leetcodeSolved ?? student.leetcodeSolved,
      codeforcesRating: opts?.snapshotValues?.codeforcesRating ?? student.codeforcesRating,
      extracurricularPoints:
        opts?.snapshotValues?.extracurricularPoints ?? student.extracurricularPoints,
      instagramFollowers: opts?.snapshotValues?.instagramFollowers ?? student.instagramFollowers,
      totalSocialFollowers:
        opts?.snapshotValues?.totalSocialFollowers ?? student.totalSocialFollowers,
      compositeScore: opts?.snapshotValues?.compositeScore ?? breakdown.compositeScore,
    };

    this.db
      .prepare(
        `INSERT INTO growth_snapshots (
          id, student_id, period_label, recorded_at, cgpa, test_avg,
          github_commits, leetcode_solved, codeforces_rating,
          extracurricular_points, instagram_followers, total_social_followers, composite_score
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        snap.id,
        snap.studentId,
        snap.periodLabel,
        snap.recordedAt,
        snap.cgpa,
        snap.testAvg,
        snap.githubCommits,
        snap.leetcodeSolved,
        snap.codeforcesRating,
        snap.extracurricularPoints,
        snap.instagramFollowers,
        snap.totalSocialFollowers,
        snap.compositeScore,
      );

    return snap;
  }

  public addTestResult(
    studentId: string,
    input: Omit<TestResult, 'id' | 'studentId'>,
    explicitId?: string,
  ): TestResult | null {
    const student = this.getStudentByIdRaw(studentId);
    if (!student) return null;

    const id = explicitId ?? crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO test_results (id, student_id, test_name, category, score, max_score, percentile, taken_on)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studentId,
        input.testName.trim(),
        input.category,
        Number(input.score),
        Number(input.maxScore),
        Number(input.percentile),
        input.takenOn,
      );

    // Recompute student's avgTestScore from all logged test results
    const rows = this.db
      .prepare('SELECT score, max_score FROM test_results WHERE student_id = ?')
      .all(studentId) as Array<{ score: number; max_score: number }>;

    if (rows.length > 0) {
      const avgPct =
        rows.reduce((acc, r) => acc + (r.max_score > 0 ? (r.score / r.max_score) * 100 : 0), 0) /
        rows.length;
      this.updateStudent(studentId, { avgTestScore: Math.round(avgPct * 10) / 10 });
    }

    return {
      id,
      studentId,
      ...input,
    };
  }

  public addActivity(
    studentId: string,
    input: Omit<ExtracurricularActivity, 'id' | 'studentId'>,
    explicitId?: string,
  ): ExtracurricularActivity | null {
    const student = this.getStudentByIdRaw(studentId);
    if (!student) return null;

    const id = explicitId ?? crypto.randomUUID();
    this.db
      .prepare(
        `INSERT INTO extracurricular_activities (
          id, student_id, title, category, role, impact_points, verified, activity_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        studentId,
        input.title.trim(),
        input.category,
        input.role.trim(),
        Number(input.impactPoints),
        input.verified ? 1 : 0,
        input.activityDate,
        input.notes?.trim() ?? '',
      );

    // Recompute extracurricular points & counts from activities
    const allActivities = this.db
      .prepare('SELECT category, impact_points FROM extracurricular_activities WHERE student_id = ?')
      .all(studentId) as Array<{ category: string; impact_points: number }>;

    const totalPts = allActivities.reduce((sum, item) => sum + Number(item.impact_points), 0);
    const hackathonsCount = allActivities.filter((item) => item.category === 'Hackathon').length;
    const publicationsCount = allActivities.filter(
      (item) => item.category === 'Research Paper',
    ).length;

    this.updateStudent(studentId, {
      extracurricularPoints: totalPts,
      hackathonsCount: Math.max(student.hackathonsCount, hackathonsCount),
      publicationsCount: Math.max(student.publicationsCount, publicationsCount),
    });

    return {
      id,
      studentId,
      ...input,
    };
  }

  public recordSyncLog(
    studentId: string,
    platform: SyncLog['platform'],
    status: SyncLog['status'],
    details: string,
  ): SyncLog {
    const id = crypto.randomUUID();
    const syncedAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO sync_logs (id, student_id, platform, status, details, synced_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, studentId, platform, status, details, syncedAt);
    return { id, studentId, platform, status, details, syncedAt };
  }

  public listShortlists(): ShortlistSummary[] {
    const lists = this.db
      .prepare('SELECT * FROM shortlists ORDER BY created_at ASC')
      .all() as Array<{ id: string; name: string; description: string; created_at: string }>;
    const members = this.db
      .prepare('SELECT shortlist_id, student_id FROM shortlist_members')
      .all() as Array<{ shortlist_id: string; student_id: string }>;

    return lists.map((l) => ({
      id: l.id,
      name: l.name,
      description: l.description,
      createdAt: l.created_at,
      memberIds: members.filter((m) => m.shortlist_id === l.id).map((m) => m.student_id),
    }));
  }

  public createShortlist(name: string, description = '', explicitId?: string): ShortlistSummary {
    const id = explicitId ?? crypto.randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare('INSERT INTO shortlists (id, name, description, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name.trim(), description.trim(), createdAt);
    return { id, name: name.trim(), description: description.trim(), createdAt, memberIds: [] };
  }

  public deleteShortlist(id: string): boolean {
    const res = this.db.prepare('DELETE FROM shortlists WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  public toggleShortlistMember(shortlistId: string, studentId: string): { member: boolean } {
    const existing = this.db
      .prepare('SELECT 1 FROM shortlist_members WHERE shortlist_id = ? AND student_id = ?')
      .get(shortlistId, studentId);

    if (existing) {
      this.db
        .prepare('DELETE FROM shortlist_members WHERE shortlist_id = ? AND student_id = ?')
        .run(shortlistId, studentId);
      return { member: false };
    }

    this.db
      .prepare(
        'INSERT INTO shortlist_members (shortlist_id, student_id, added_at) VALUES (?, ?, ?)',
      )
      .run(shortlistId, studentId, new Date().toISOString());
    return { member: true };
  }

  public clearSampleStudents(): number {
    const res = this.db.prepare('DELETE FROM students WHERE is_sample = 1').run();
    this.setMeta('sample_cleared', 'true');
    return Number(res.changes);
  }
}
