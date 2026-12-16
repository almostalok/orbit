import type { OrbitDatabase } from './db.js';
import type { StudentRecord } from '../shared/types.js';

export interface PlatformSyncOutcome {
  platform: 'GitHub' | 'LeetCode' | 'Codeforces';
  status: 'success' | 'error';
  message: string;
}

export interface SyncStudentResult {
  student: StudentRecord;
  outcomes: PlatformSyncOutcome[];
}

async function fetchGitHubStats(username: string): Promise<{
  repos: number;
  followers: number;
  stars: number;
  commits90d: number;
  topLanguages: string[];
}> {
  const cleanUser = encodeURIComponent(username.trim());
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Orbit-College-Tracker/1.0',
  };

  const userRes = await fetch(`https://api.github.com/users/${cleanUser}`, {
    headers,
    signal: AbortSignal.timeout(7000),
  });

  if (!userRes.ok) {
    throw new Error(`GitHub returned ${userRes.status} for @${username}`);
  }
  const userJson = (await userRes.json()) as {
    public_repos?: number;
    followers?: number;
  };

  const reposRes = await fetch(
    `https://api.github.com/users/${cleanUser}/repos?per_page=100&sort=updated`,
    { headers, signal: AbortSignal.timeout(7000) },
  );
  let stars = 0;
  const langCounts = new Map<string, number>();

  if (reposRes.ok) {
    const reposJson = (await reposRes.json()) as Array<{
      stargazers_count?: number;
      language?: string | null;
    }>;
    for (const r of reposJson) {
      stars += Number(r.stargazers_count ?? 0);
      if (r.language) {
        langCounts.set(r.language, (langCounts.get(r.language) ?? 0) + 1);
      }
    }
  }

  const eventsRes = await fetch(
    `https://api.github.com/users/${cleanUser}/events/public?per_page=100`,
    { headers, signal: AbortSignal.timeout(7000) },
  );
  let commits90d = 0;
  if (eventsRes.ok) {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    const eventsJson = (await eventsRes.json()) as Array<{
      type?: string;
      created_at?: string;
      payload?: { size?: number; commits?: unknown[] };
    }>;
    for (const ev of eventsJson) {
      if (ev.type === 'PushEvent' && ev.created_at) {
        const ts = Date.parse(ev.created_at);
        if (!Number.isNaN(ts) && ts >= cutoff) {
          commits90d += Number(ev.payload?.size ?? ev.payload?.commits?.length ?? 1);
        }
      }
    }
  }

  const topLanguages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([lang]) => lang);

  return {
    repos: Number(userJson.public_repos ?? 0),
    followers: Number(userJson.followers ?? 0),
    stars,
    commits90d,
    topLanguages,
  };
}

async function fetchLeetCodeStats(username: string): Promise<{
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  contestRating: number;
}> {
  const query = `
    query getUserProfile($username: String!) {
      matchedUser(username: $username) {
        submitStats: submitStatsGlobal {
          acSubmissionNum {
            difficulty
            count
          }
        }
      }
      userContestRanking(username: $username) {
        rating
      }
    }
  `;

  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Referer: 'https://leetcode.com',
      'User-Agent': 'Orbit-College-Tracker/1.0',
    },
    body: JSON.stringify({ query, variables: { username: username.trim() } }),
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) {
    throw new Error(`LeetCode returned ${res.status} for ${username}`);
  }

  const json = (await res.json()) as {
    data?: {
      matchedUser?: {
        submitStats?: {
          acSubmissionNum?: Array<{ difficulty: string; count: number }>;
        };
      } | null;
      userContestRanking?: { rating?: number } | null;
    };
  };

  if (!json.data?.matchedUser) {
    throw new Error(`LeetCode profile not found for ${username}`);
  }

  const nums = json.data.matchedUser.submitStats?.acSubmissionNum ?? [];
  const byDiff = new Map<string, number>();
  for (const item of nums) {
    byDiff.set(item.difficulty, Number(item.count ?? 0));
  }

  return {
    solved: byDiff.get('All') ?? 0,
    easy: byDiff.get('Easy') ?? 0,
    medium: byDiff.get('Medium') ?? 0,
    hard: byDiff.get('Hard') ?? 0,
    contestRating: Math.round(Number(json.data.userContestRanking?.rating ?? 0)),
  };
}

async function fetchCodeforcesStats(handle: string): Promise<{
  rating: number;
  maxRating: number;
}> {
  const res = await fetch(
    `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle.trim())}`,
    {
      headers: { 'User-Agent': 'Orbit-College-Tracker/1.0' },
      signal: AbortSignal.timeout(7000),
    },
  );
  if (!res.ok) {
    throw new Error(`Codeforces returned ${res.status} for ${handle}`);
  }
  const json = (await res.json()) as {
    status: string;
    comment?: string;
    result?: Array<{ rating?: number; maxRating?: number }>;
  };

  if (json.status !== 'OK' || !json.result?.[0]) {
    throw new Error(json.comment ?? `Codeforces handle not found: ${handle}`);
  }

  return {
    rating: Number(json.result[0].rating ?? 0),
    maxRating: Number(json.result[0].maxRating ?? 0),
  };
}

/**
 * Queries live public coding APIs for all configured handles on a student profile,
 * updates SQLite metrics, logs outcomes, and marks real synced records as non-sample when requested.
 */
export async function syncStudentPlatforms(
  db: OrbitDatabase,
  studentId: string,
  options?: { markRealOnSuccess?: boolean },
): Promise<SyncStudentResult | null> {
  const student = db.getStudentByIdRaw(studentId);
  if (!student) return null;

  const outcomes: PlatformSyncOutcome[] = [];
  const patch: Parameters<OrbitDatabase['updateStudent']>[1] = {};
  let anySuccess = false;

  if (student.githubUsername.trim()) {
    try {
      const gh = await fetchGitHubStats(student.githubUsername);
      patch.githubRepos = gh.repos;
      patch.githubFollowers = gh.followers;
      patch.githubStars = gh.stars;
      if (gh.commits90d > 0) {
        patch.githubCommits90d = gh.commits90d;
      }
      if (gh.topLanguages.length > 0) {
        patch.githubTopLanguages = gh.topLanguages;
      }
      const msg = `Synced @${student.githubUsername}: ${gh.repos} repos, ${gh.stars} stars, ${gh.followers} followers.`;
      db.recordSyncLog(student.id, 'GitHub', 'success', msg);
      outcomes.push({ platform: 'GitHub', status: 'success', message: msg });
      anySuccess = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub sync failed';
      db.recordSyncLog(student.id, 'GitHub', 'error', msg);
      outcomes.push({ platform: 'GitHub', status: 'error', message: msg });
    }
  }

  if (student.leetcodeUsername.trim()) {
    try {
      const lc = await fetchLeetCodeStats(student.leetcodeUsername);
      patch.leetcodeSolved = lc.solved;
      patch.leetcodeEasy = lc.easy;
      patch.leetcodeMedium = lc.medium;
      patch.leetcodeHard = lc.hard;
      if (lc.contestRating > 0) {
        patch.leetcodeContestRating = lc.contestRating;
      }
      const msg = `Synced ${student.leetcodeUsername}: ${lc.solved} solved (${lc.hard} hard).`;
      db.recordSyncLog(student.id, 'LeetCode', 'success', msg);
      outcomes.push({ platform: 'LeetCode', status: 'success', message: msg });
      anySuccess = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LeetCode sync failed';
      db.recordSyncLog(student.id, 'LeetCode', 'error', msg);
      outcomes.push({ platform: 'LeetCode', status: 'error', message: msg });
    }
  }

  if (student.codeforcesHandle.trim()) {
    try {
      const cf = await fetchCodeforcesStats(student.codeforcesHandle);
      patch.codeforcesRating = cf.rating;
      patch.codeforcesMaxRating = cf.maxRating;
      const msg = `Synced ${student.codeforcesHandle}: rating ${cf.rating} (max ${cf.maxRating}).`;
      db.recordSyncLog(student.id, 'Codeforces', 'success', msg);
      outcomes.push({ platform: 'Codeforces', status: 'success', message: msg });
      anySuccess = true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Codeforces sync failed';
      db.recordSyncLog(student.id, 'Codeforces', 'error', msg);
      outcomes.push({ platform: 'Codeforces', status: 'error', message: msg });
    }
  }

  if (anySuccess) {
    patch.lastSyncedAt = new Date().toISOString();
    if (options?.markRealOnSuccess) {
      patch.isSample = false;
    }
  }

  const updated = db.updateStudent(student.id, patch) ?? student;
  return { student: updated, outcomes };
}
