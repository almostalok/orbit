# Orbit Design Direction

Reading this as: **College Talent Examination & Student Growth Ledger** for placement coordinators, academic deans, and engineering leads, in an **Editorial Academic Ledger** style, dial **ENERGY 1 / RHYTHM 2 / MOTION 1**.

## Dials

- **ENERGY 1 (Calm):** High-clarity institutional authority. Information hierarchy leads with rank, verified numbers, and longitudinal deltas rather than visual noise.
- **RHYTHM 2 (Balanced):** Structured tabular leaderboard paired with an asymmetric filter and lens bar; individual student pages alternate a high-level trajectory chart band with domain-specific ledgers (coding, academics & tests, extracurriculars, social reach).
- **MOTION 1 (Restrained):** Hover states, focus rings, collapsible drawer transitions, and crisp tab switches only. Zero looping pulses, zero bouncing cards. All non-essential transitions respect `prefers-reduced-motion: reduce`.

## Palette (2 Core Neutrals + 1 Deliberate Accent)

All foreground/background pairs are verified to satisfy WCAG AA (>= 4.5:1 normal text, >= 3.0:1 large text and interactive control borders).

### Light Mode: Archival Paper (Default)
- Canvas background: `#F7F5F0`
- Elevated sheet / table surface: `#FFFFFF`
- Recessed ledger band: `#EFECE5`
- Primary ink: `#16191D`
- Secondary ink: `#4B535E`
- Control & structural border (3:1+ for interactive controls): `#727983` (interactive edges), `#DCD6CA` (hairline table dividers)
- Deliberate accent (Terracotta Vermilion): `#B44324` (white `#FFFFFF` ink on accent; hover `#96351A`)
- Functional status colors (paired with text/icon labels, never color alone):
  - Growth / Verified: `#1B6644`
  - Caution / Backlog: `#8C5308`
  - Error / Critical: `#B3261E`

### Dark Mode: Ink Slate (User-Toggleable)
- Canvas background: `#111317`
- Elevated sheet / table surface: `#191D24`
- Recessed ledger band: `#222730`
- Primary ink: `#F2EFE9`
- Secondary ink: `#B0B7C3`
- Control & structural border: `#667080` (interactive edges), `#2D333E` (hairline dividers)
- Deliberate accent (Warm Vermilion): `#EA7A57` (dark ink `#111317` on accent for >7:1 contrast; hover `#F28E6E`)
- Functional status colors:
  - Growth / Verified: `#5FD39B`
  - Caution / Backlog: `#F0B45A`
  - Error / Critical: `#F28B82`

## Typography

- **Headings & Student Display Names:** `'Source Serif 4', Georgia, serif` gives institutional ledger gravitas and cleanly separates editorial titles from dense metrics.
- **UI, Filters & Tables:** `'IBM Plex Sans', system-ui, sans-serif` with `font-variant-numeric: tabular-nums` on all numeric cells so multi-digit columns align down to the pixel.
- **Identifiers & Handles:** `'IBM Plex Mono', ui-monospace, monospace` restricted strictly to roll numbers (`CS23B014`), platform handles (`@handle`), and rank indices (`01`).

## Visual Craft & Decisions (Purpose-Gate Record)

- **No decorative badges or emojis:** Badges exist strictly for real placement status, backlog alerts, active filter counts, and the explicit `[SAMPLE DATASET]` banner.
- **No gradient backdrops or glow:** Depth comes from solid paper/surface contrast, crisp `1px` rules, subtle `--shadow-summary` elevation on primary trajectory summary panels (`.surface-summary`) to distinguish them from flat domain ledgers (`.surface`), and `--shadow-float` reserved for active modals and comparison docks (`R-12`, `R-31`).
- **Identity Motif:** Custom geometric Orbit SVG emblem (two intersecting orbital ellipses with an academic focal node) paired with numbered ledger rows (`01`, `02`, ...) and vertical rule accents on active states (`R-01` functional active marker).
- **Honest Assets (`R-23`, `R-38`):** Student avatars are typographic monogram badges derived from initials. Any pre-seeded sample students carry `isSample: true` and trigger a persistent, clear `[SAMPLE DATASET]` indicator with one-click data clear and CSV import options.
