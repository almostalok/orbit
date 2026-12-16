import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { OrbitDatabase } from '../server/db.js';
import { seedSampleDataset } from '../server/seed.js';
import { createApp } from '../server/app.js';
import type { LeaderboardResponse, StudentDetailResponse } from '../shared/types.js';

async function startTestServer() {
  const db = new OrbitDatabase(':memory:');
  seedSampleDataset(db);
  const app = createApp(db);
  const server = http.createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    db,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

test('Orbit API supports leaderboard filtering, student growth updates, CSV import, and sample clearing', async () => {
  const ctx = await startTestServer();
  try {
    // 1. Seeded leaderboard returns sample records and supports filtering
    const lbRes = await fetch(`${ctx.baseUrl}/api/leaderboard?minInstagramFollowers=10000&zeroBacklogsOnly=true`);
    assert.equal(lbRes.status, 200);
    const lb = (await lbRes.json()) as LeaderboardResponse;
    assert.ok(lb.sampleCount >= 10);
    assert.ok(lb.students.length >= 2);
    assert.ok(lb.students.every((s) => s.instagramFollowers >= 10000 && s.backlogs === 0));

    // 2. Create real student
    const createRes = await fetch(`${ctx.baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rollNumber: 'CS24B999',
        fullName: 'Priya Menon',
        email: 'priya@campus.edu',
        department: 'CSE',
        batchYear: 2027,
        semester: 5,
        track: 'Systems',
        cgpa: 9.1,
        avgTestScore: 80,
        instagramHandle: 'priya.dev',
        instagramFollowers: 3200,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as StudentDetailResponse;
    assert.equal(created.student.isSample, false);
    assert.equal(created.snapshots.length, 1);

    // 3. Log test result and verify avgTestScore updates
    const testRes = await fetch(`${ctx.baseUrl}/api/students/${created.student.id}/tests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testName: 'OS Kernel Assessment',
        category: 'Academic Exam',
        score: 94,
        maxScore: 100,
      }),
    });
    assert.equal(testRes.status, 201);
    const afterTest = (await testRes.json()) as StudentDetailResponse;
    assert.equal(afterTest.testResults.length, 1);
    assert.equal(afterTest.student.avgTestScore, 94);

    // 4. Log extracurricular activity and verify points update
    const actRes = await fetch(`${ctx.baseUrl}/api/students/${created.student.id}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Systems Hack 2026',
        category: 'Hackathon',
        role: '1st Place',
        impactPoints: 40,
      }),
    });
    assert.equal(actRes.status, 201);
    const afterAct = (await actRes.json()) as StudentDetailResponse;
    assert.equal(afterAct.student.extracurricularPoints, 40);
    assert.equal(afterAct.student.hackathonsCount, 1);

    // 5. Add growth snapshot
    const snapRes = await fetch(`${ctx.baseUrl}/api/students/${created.student.id}/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodLabel: 'Sem 5 End' }),
    });
    assert.equal(snapRes.status, 201);
    const afterSnap = (await snapRes.json()) as StudentDetailResponse;
    assert.equal(afterSnap.snapshots.length, 2);

    // 6. Bulk CSV import
    const csvRes = await fetch(`${ctx.baseUrl}/api/import/csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        csv: 'rollNumber,fullName,department,batchYear,cgpa\nEC24B888,Karan Bose,ECE,2027,8.7',
      }),
    });
    assert.equal(csvRes.status, 201);
    const csvJson = (await csvRes.json()) as { createdCount: number };
    assert.equal(csvJson.createdCount, 1);

    // 7. Clear sample dataset preserves real students
    const clearRes = await fetch(`${ctx.baseUrl}/api/dataset/clear-sample`, { method: 'POST' });
    assert.equal(clearRes.status, 200);
    const afterClearRes = await fetch(`${ctx.baseUrl}/api/leaderboard`);
    const afterClear = (await afterClearRes.json()) as LeaderboardResponse;
    assert.equal(afterClear.sampleCount, 0);
    assert.equal(afterClear.realCount, 2);
  } finally {
    await ctx.close();
  }
});
