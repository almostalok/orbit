# Orbit

College student growth tracking and talent leaderboard platform.

Orbit helps colleges, placement cells, and faculty monitor individual student trajectories across coding platforms, semester academics, assessments, extracurriculars, and social reach, then examine cohorts through multi-facet leaderboard filters.

## Tracked Dimensions

- **Coding Platforms**: GitHub (repositories, 90-day commits, stars, followers, top languages), LeetCode (solved count by Easy/Medium/Hard, contest rating), Codeforces, CodeChef, HackerRank, and Kaggle. Live sync fetches public profiles from GitHub, LeetCode GraphQL, and Codeforces APIs.
- **Academics & Assessments**: CGPA, latest SGPA, attendance percentage, credits completed, active backlogs, aptitude, core CS score, and granular test result logs.
- **Extracurricular Activities**: Verified hackathons, club leadership, research papers, open source contributions, sports/cultural achievements, and impact points.
- **Social Reach**: Follower counts across Instagram, LinkedIn, X, and YouTube.

## Key Capabilities

- **Filterable Talent Leaderboard (`/`)**: Filter by search query, department, batch year, placement status, shortlist cohort, primary track, GitHub language, zero backlogs, data source, and minimum thresholds (CGPA, test average, LeetCode solved, GitHub commits, Codeforces rating, activity points, Instagram followers, total social reach). Switch scoring perspectives via Talent Lenses (`Balanced`, `Engineering & Problem Solving`, `Academic & Research`, `Campus Leaders & Reach`, `Institution Custom`) and export filtered results to CSV.
- **Individual Student 360 Growth Profile (`/students/:id`)**: Interactive multi-metric trajectory chart across semesters/checkpoints, sub-index breakdown, live GitHub/LeetCode/Codeforces sync, inline test result logging, activity logging, handle/social editor, and sync audit trail.
- **Candidate Comparison (`/compare`)**: Side-by-side matrix comparing up to 4 candidates with automatic leading-metric highlights.
- **Bulk CSV Import & Live Sync (`/import`)**: Downloadable CSV template, bulk upsert by roll number, sample dataset clear/restore controls, and per-student live platform sync.
- **Custom Index Weights & Shortlists (`/scoring`)**: Adjust institutional weights across all 5 domains with live top-rank preview, and create/manage placement shortlist cohorts.

## Tech Stack

- **Frontend**: React 19, TypeScript, React Router, Vite, custom CSS design tokens (Archival Paper light mode + Ink Slate dark mode)
- **Backend**: Node.js 24 (`node:sqlite`), Express 5, TypeScript
- **Testing**: `node:test` via `tsx`

## Running Locally

```bash
npm install
npm run dev
```

- Web UI (Vite): `http://localhost:5173`
- API Server: `http://localhost:3001`

### Production Build & Start

```bash
npm run build
npm start
```

### Verification Tests

```bash
npm test
```
