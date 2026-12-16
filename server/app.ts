import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { OrbitDatabase, CreateStudentInput } from './db.js';
import { seedSampleDataset } from './seed.js';
import { syncStudentPlatforms } from './sync.js';
import { CSV_TEMPLATE_HEADERS, parseStudentsCsv, serializeLeaderboardCsv } from './csv.js';
import { filterAndSortStudents } from '../shared/scoring.js';
import type {
  LeaderboardFilters,
  LeaderboardResponse,
  PlacementStatus,
  ScoringWeights,
  SortField,
  TalentLensId,
} from '../shared/types.js';

function parseFiltersFromQuery(query: Record<string, unknown>): LeaderboardFilters {
  const numOpt = (key: string): number | undefined => {
    const val = query[key];
    if (val === undefined || val === null || val === '') return undefined;
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : undefined;
  };

  return {
    search: typeof query.search === 'string' ? query.search : undefined,
    department: typeof query.department === 'string' ? query.department : undefined,
    batchYear:
      query.batchYear && query.batchYear !== 'all' ? Number(query.batchYear) : 'all',
    placementStatus:
      typeof query.placementStatus === 'string'
        ? (query.placementStatus as PlacementStatus | 'all')
        : 'all',
    track: typeof query.track === 'string' ? query.track : undefined,
    language: typeof query.language === 'string' ? query.language : undefined,
    dataSource:
      query.dataSource === 'real' || query.dataSource === 'sample' ? query.dataSource : 'all',
    shortlistId: typeof query.shortlistId === 'string' ? query.shortlistId : undefined,
    zeroBacklogsOnly: query.zeroBacklogsOnly === 'true' || query.zeroBacklogsOnly === '1',
    minCgpa: numOpt('minCgpa'),
    minTestAvg: numOpt('minTestAvg'),
    minLeetcode: numOpt('minLeetcode'),
    minGithubCommits: numOpt('minGithubCommits'),
    minCodeforces: numOpt('minCodeforces'),
    minExtracurricular: numOpt('minExtracurricular'),
    minInstagramFollowers: numOpt('minInstagramFollowers'),
    minTotalSocial: numOpt('minTotalSocial'),
    lens:
      typeof query.lens === 'string'
        ? (query.lens as TalentLensId)
        : 'balanced',
    sortBy: (typeof query.sortBy === 'string' ? query.sortBy : 'composite') as SortField,
    sortDir: query.sortDir === 'asc' ? 'asc' : 'desc',
  };
}

export function createApp(db: OrbitDatabase): express.Express {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'orbit-api' });
  });

  app.get('/api/leaderboard', (req, res) => {
    const filters = parseFiltersFromQuery(req.query as Record<string, unknown>);
    const { students: allScored, activeWeights } = db.listScoredStudents(filters.lens);
    const filtered = filterAndSortStudents(allScored, filters);

    const departments = [...new Set(allScored.map((s) => s.department))].sort();
    const batchYears = [...new Set(allScored.map((s) => s.batchYear))].sort((a, b) => a - b);
    const tracks = [...new Set(allScored.map((s) => s.track))].sort();
    const languages = [
      ...new Set(allScored.flatMap((s) => s.githubTopLanguages)),
    ].sort();

    const response: LeaderboardResponse = {
      students: filtered,
      totalCount: allScored.length,
      sampleCount: allScored.filter((s) => s.isSample).length,
      realCount: allScored.filter((s) => !s.isSample).length,
      departments,
      batchYears,
      tracks,
      languages,
      activeWeights,
      activeLens: filters.lens ?? 'balanced',
      shortlists: db.listShortlists(),
    };
    res.json(response);
  });

  app.get('/api/leaderboard/export.csv', (req, res) => {
    const filters = parseFiltersFromQuery(req.query as Record<string, unknown>);
    const { students: allScored } = db.listScoredStudents(filters.lens);
    const filtered = filterAndSortStudents(allScored, filters);
    const csv = serializeLeaderboardCsv(filtered);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orbit-talent-leaderboard.csv"');
    res.send(csv);
  });

  app.get('/api/students/:id', (req, res) => {
    const lens =
      typeof req.query.lens === 'string' ? (req.query.lens as TalentLensId) : 'balanced';
    const detail = db.getStudentDetail(req.params.id, lens);
    if (!detail) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json(detail);
  });

  app.post('/api/students', (req, res) => {
    const body = req.body as Partial<CreateStudentInput>;
    if (!body.rollNumber?.trim() || !body.fullName?.trim() || !body.department?.trim()) {
      res.status(400).json({
        error: 'rollNumber, fullName, and department are required.',
      });
      return;
    }
    try {
      const created = db.createStudent({
        ...body,
        rollNumber: body.rollNumber,
        fullName: body.fullName,
        email: body.email?.trim() || `${body.rollNumber.trim().toLowerCase()}@campus.edu`,
        department: body.department,
        batchYear: Number(body.batchYear ?? 2027),
        semester: Number(body.semester ?? 5),
        track: body.track?.trim() || 'Full Stack',
        isSample: false,
      });
      db.recordSyncLog(created.id, 'Manual', 'success', 'Student profile created.');
      res.status(201).json(db.getStudentDetail(created.id));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create student.';
      res.status(409).json({ error: message });
    }
  });

  app.patch('/api/students/:id', (req, res) => {
    const updated = db.updateStudent(req.params.id, req.body as Partial<CreateStudentInput>);
    if (!updated) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json(db.getStudentDetail(updated.id));
  });

  app.delete('/api/students/:id', (req, res) => {
    const deleted = db.deleteStudent(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/students/:id/tests', (req, res) => {
    const body = req.body as {
      testName?: string;
      category?: 'Academic Exam' | 'Coding Assessment' | 'Aptitude' | 'System Design';
      score?: number;
      maxScore?: number;
      percentile?: number;
      takenOn?: string;
    };
    if (!body.testName?.trim() || typeof body.score !== 'number' || typeof body.maxScore !== 'number') {
      res.status(400).json({ error: 'testName, score, and maxScore are required.' });
      return;
    }
    const created = db.addTestResult(req.params.id, {
      testName: body.testName,
      category: body.category ?? 'Academic Exam',
      score: body.score,
      maxScore: body.maxScore > 0 ? body.maxScore : 100,
      percentile: Number(body.percentile ?? Math.min(99.9, Math.round((body.score / (body.maxScore || 100)) * 100))),
      takenOn: body.takenOn || new Date().toISOString().slice(0, 10),
    });
    if (!created) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.status(201).json(db.getStudentDetail(req.params.id));
  });

  app.post('/api/students/:id/activities', (req, res) => {
    const body = req.body as {
      title?: string;
      category?:
        | 'Hackathon'
        | 'Club Leadership'
        | 'Research Paper'
        | 'Open Source'
        | 'Sports / Cultural'
        | 'Community';
      role?: string;
      impactPoints?: number;
      verified?: boolean;
      activityDate?: string;
      notes?: string;
    };
    if (!body.title?.trim() || !body.role?.trim()) {
      res.status(400).json({ error: 'title and role are required.' });
      return;
    }
    const created = db.addActivity(req.params.id, {
      title: body.title,
      category: body.category ?? 'Club Leadership',
      role: body.role,
      impactPoints: Number(body.impactPoints ?? 15),
      verified: body.verified ?? true,
      activityDate: body.activityDate || new Date().toISOString().slice(0, 10),
      notes: body.notes ?? '',
    });
    if (!created) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.status(201).json(db.getStudentDetail(req.params.id));
  });

  app.post('/api/students/:id/snapshots', (req, res) => {
    const body = req.body as { periodLabel?: string; recordedAt?: string };
    const snap = db.addGrowthSnapshot(req.params.id, {
      periodLabel: body.periodLabel?.trim() || undefined,
      recordedAt: body.recordedAt?.trim() || undefined,
    });
    if (!snap) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.status(201).json(db.getStudentDetail(req.params.id));
  });

  app.post('/api/students/:id/sync', async (req, res) => {
    const result = await syncStudentPlatforms(db, req.params.id, {
      markRealOnSuccess: Boolean((req.body as { markReal?: boolean } | undefined)?.markReal),
    });
    if (!result) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    res.json({
      outcomes: result.outcomes,
      detail: db.getStudentDetail(req.params.id),
    });
  });

  app.get('/api/import/template.csv', (_req, res) => {
    const example = [
      CSV_TEMPLATE_HEADERS.join(','),
      [
        'CS24B102',
        'Student Full Name',
        'student@campus.edu',
        'CSE',
        '2027',
        '5',
        'Full Stack',
        'Available',
        '8.90',
        '9.10',
        '92',
        '0',
        '88',
        '86',
        '90',
        'octocat',
        '12',
        '84',
        '40',
        'TypeScript;Python',
        'leetcode_user',
        '240',
        '32',
        '1680',
        'cf_handle',
        '1420',
        '65',
        '3',
        '0',
        'Coding Club Lead',
        'student_ig',
        '1850',
        '1200',
        '450',
        '0',
      ].join(','),
    ].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="orbit-import-template.csv"');
    res.send(example);
  });

  app.post('/api/import/csv', (req, res) => {
    const body = req.body as { csv?: string; syncAfterImport?: boolean };
    if (!body.csv?.trim()) {
      res.status(400).json({ error: 'Provide CSV content in the csv field.' });
      return;
    }
    const { records, errors } = parseStudentsCsv(body.csv);
    if (records.length === 0) {
      res.status(400).json({ error: errors[0] ?? 'No valid student rows found.', errors });
      return;
    }

    let createdCount = 0;
    let updatedCount = 0;
    const importedIds: string[] = [];

    for (const rec of records) {
      const { student, created } = db.upsertStudentByRollNumber(rec);
      importedIds.push(student.id);
      if (created) createdCount++;
      else updatedCount++;
      db.recordSyncLog(student.id, 'CSV Import', 'success', 'Imported via CSV bulk upload.');
    }

    res.status(201).json({
      createdCount,
      updatedCount,
      errors,
      importedIds,
    });
  });

  app.get('/api/scoring', (_req, res) => {
    res.json({ weights: db.getScoringWeights() });
  });

  app.put('/api/scoring', (req, res) => {
    const body = req.body as Partial<ScoringWeights>;
    const weights: ScoringWeights = {
      academics: Number(body.academics ?? 0),
      coding: Number(body.coding ?? 0),
      tests: Number(body.tests ?? 0),
      extracurricular: Number(body.extracurricular ?? 0),
      social: Number(body.social ?? 0),
    };
    const sum =
      weights.academics +
      weights.coding +
      weights.tests +
      weights.extracurricular +
      weights.social;
    if (sum <= 0) {
      res.status(400).json({ error: 'At least one scoring weight must be greater than zero.' });
      return;
    }
    res.json({ weights: db.updateScoringWeights(weights) });
  });

  app.get('/api/shortlists', (_req, res) => {
    res.json({ shortlists: db.listShortlists() });
  });

  app.post('/api/shortlists', (req, res) => {
    const body = req.body as { name?: string; description?: string };
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Shortlist name is required.' });
      return;
    }
    try {
      const shortlist = db.createShortlist(body.name, body.description ?? '');
      res.status(201).json({ shortlist });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create shortlist.';
      res.status(409).json({ error: message });
    }
  });

  app.delete('/api/shortlists/:id', (req, res) => {
    const ok = db.deleteShortlist(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Shortlist not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/shortlists/:id/toggle', (req, res) => {
    const body = req.body as { studentId?: string };
    if (!body.studentId) {
      res.status(400).json({ error: 'studentId is required.' });
      return;
    }
    try {
      const result = db.toggleShortlistMember(req.params.id, body.studentId);
      res.json({ ...result, shortlists: db.listShortlists() });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to update shortlist.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/dataset/clear-sample', (_req, res) => {
    const deleted = db.clearSampleStudents();
    res.json({ deleted });
  });

  app.post('/api/dataset/restore-sample', (_req, res) => {
    const seeded = seedSampleDataset(db, true);
    res.json({ restored: seeded });
  });

  // Serve built Vite static files when dist exists (used by `npm start` or preview)
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const distDir = path.resolve(currentDir, '../../dist');
  const distAltDir = path.resolve(currentDir, '../dist');
  const staticDir = fs.existsSync(path.join(distDir, 'index.html'))
    ? distDir
    : fs.existsSync(path.join(distAltDir, 'index.html'))
      ? distAltDir
      : null;

  if (staticDir) {
    app.use(express.static(staticDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  return app;
}
