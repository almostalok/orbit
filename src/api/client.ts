import type {
  ExtracurricularActivity,
  LeaderboardFilters,
  LeaderboardResponse,
  ScoringWeights,
  ShortlistSummary,
  StudentDetailResponse,
  TestResult,
} from '@shared/types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

export function buildLeaderboardQuery(filters: LeaderboardFilters): string {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.department && filters.department !== 'all') params.set('department', filters.department);
  if (filters.batchYear && filters.batchYear !== 'all')
    params.set('batchYear', String(filters.batchYear));
  if (filters.placementStatus && filters.placementStatus !== 'all')
    params.set('placementStatus', filters.placementStatus);
  if (filters.track && filters.track !== 'all') params.set('track', filters.track);
  if (filters.language && filters.language !== 'all') params.set('language', filters.language);
  if (filters.dataSource && filters.dataSource !== 'all')
    params.set('dataSource', filters.dataSource);
  if (filters.shortlistId && filters.shortlistId !== 'all')
    params.set('shortlistId', filters.shortlistId);
  if (filters.zeroBacklogsOnly) params.set('zeroBacklogsOnly', 'true');
  if (filters.minCgpa && filters.minCgpa > 0) params.set('minCgpa', String(filters.minCgpa));
  if (filters.minTestAvg && filters.minTestAvg > 0)
    params.set('minTestAvg', String(filters.minTestAvg));
  if (filters.minLeetcode && filters.minLeetcode > 0)
    params.set('minLeetcode', String(filters.minLeetcode));
  if (filters.minGithubCommits && filters.minGithubCommits > 0)
    params.set('minGithubCommits', String(filters.minGithubCommits));
  if (filters.minCodeforces && filters.minCodeforces > 0)
    params.set('minCodeforces', String(filters.minCodeforces));
  if (filters.minExtracurricular && filters.minExtracurricular > 0)
    params.set('minExtracurricular', String(filters.minExtracurricular));
  if (filters.minInstagramFollowers && filters.minInstagramFollowers > 0)
    params.set('minInstagramFollowers', String(filters.minInstagramFollowers));
  if (filters.minTotalSocial && filters.minTotalSocial > 0)
    params.set('minTotalSocial', String(filters.minTotalSocial));
  if (filters.lens) params.set('lens', filters.lens);
  if (filters.sortBy) params.set('sortBy', filters.sortBy);
  if (filters.sortDir) params.set('sortDir', filters.sortDir);
  return params.toString();
}

export const api = {
  getLeaderboard(filters: LeaderboardFilters): Promise<LeaderboardResponse> {
    const qs = buildLeaderboardQuery(filters);
    return requestJson<LeaderboardResponse>(`/api/leaderboard${qs ? `?${qs}` : ''}`);
  },

  getStudent(id: string, lens?: string): Promise<StudentDetailResponse> {
    const qs = lens ? `?lens=${encodeURIComponent(lens)}` : '';
    return requestJson<StudentDetailResponse>(`/api/students/${encodeURIComponent(id)}${qs}`);
  },

  createStudent(payload: Record<string, unknown>): Promise<StudentDetailResponse> {
    return requestJson<StudentDetailResponse>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStudent(id: string, payload: Record<string, unknown>): Promise<StudentDetailResponse> {
    return requestJson<StudentDetailResponse>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteStudent(id: string): Promise<{ ok: boolean }> {
    return requestJson<{ ok: boolean }>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  addTestResult(
    studentId: string,
    payload: Omit<TestResult, 'id' | 'studentId'>,
  ): Promise<StudentDetailResponse> {
    return requestJson<StudentDetailResponse>(
      `/api/students/${encodeURIComponent(studentId)}/tests`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  addActivity(
    studentId: string,
    payload: Omit<ExtracurricularActivity, 'id' | 'studentId'>,
  ): Promise<StudentDetailResponse> {
    return requestJson<StudentDetailResponse>(
      `/api/students/${encodeURIComponent(studentId)}/activities`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  addSnapshot(
    studentId: string,
    payload: { periodLabel?: string; recordedAt?: string },
  ): Promise<StudentDetailResponse> {
    return requestJson<StudentDetailResponse>(
      `/api/students/${encodeURIComponent(studentId)}/snapshots`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  syncStudent(
    studentId: string,
    markReal = false,
  ): Promise<{
    outcomes: Array<{ platform: string; status: 'success' | 'error'; message: string }>;
    detail: StudentDetailResponse;
  }> {
    return requestJson(`/api/students/${encodeURIComponent(studentId)}/sync`, {
      method: 'POST',
      body: JSON.stringify({ markReal }),
    });
  },

  importCsv(csv: string): Promise<{
    createdCount: number;
    updatedCount: number;
    errors: string[];
    importedIds: string[];
  }> {
    return requestJson('/api/import/csv', {
      method: 'POST',
      body: JSON.stringify({ csv }),
    });
  },

  getScoring(): Promise<{ weights: ScoringWeights }> {
    return requestJson('/api/scoring');
  },

  updateScoring(weights: ScoringWeights): Promise<{ weights: ScoringWeights }> {
    return requestJson('/api/scoring', {
      method: 'PUT',
      body: JSON.stringify(weights),
    });
  },

  getShortlists(): Promise<{ shortlists: ShortlistSummary[] }> {
    return requestJson('/api/shortlists');
  },

  createShortlist(name: string, description: string): Promise<{ shortlist: ShortlistSummary }> {
    return requestJson('/api/shortlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  },

  deleteShortlist(id: string): Promise<{ ok: boolean }> {
    return requestJson(`/api/shortlists/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  toggleShortlist(
    shortlistId: string,
    studentId: string,
  ): Promise<{ member: boolean; shortlists: ShortlistSummary[] }> {
    return requestJson(`/api/shortlists/${encodeURIComponent(shortlistId)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ studentId }),
    });
  },

  clearSampleData(): Promise<{ deleted: number }> {
    return requestJson('/api/dataset/clear-sample', { method: 'POST' });
  },

  restoreSampleData(): Promise<{ restored: boolean }> {
    return requestJson('/api/dataset/restore-sample', { method: 'POST' });
  },
};
