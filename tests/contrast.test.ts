import test from 'node:test';
import assert from 'node:assert/strict';

function linearize(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

test('All light and dark mode theme token pairings pass WCAG AA contrast', () => {
  const lightPairs: Array<[string, string, number, string]> = [
    ['#16191D', '#F7F5F0', 4.5, 'light primary ink on canvas'],
    ['#16191D', '#FFFFFF', 4.5, 'light primary ink on surface'],
    ['#4B535E', '#F7F5F0', 4.5, 'light secondary ink on canvas'],
    ['#4B535E', '#FFFFFF', 4.5, 'light secondary ink on surface'],
    ['#4B535E', '#EFECE5', 4.5, 'light secondary ink on recessed'],
    ['#FFFFFF', '#B44324', 4.5, 'light accent button text'],
    ['#B44324', '#F7F5F0', 4.5, 'light accent link on canvas'],
    ['#B44324', '#EFECE5', 4.5, 'light accent on recessed'],
    ['#B44324', '#FBF0EC', 4.5, 'light accent on active tint'],
    ['#B44324', '#F2EFE8', 4.5, 'light accent on hover surface'],
    ['#1B6644', '#E8F4EE', 4.5, 'light success text on status bg'],
    ['#1B6644', '#FFFFFF', 4.5, 'light success text on surface'],
    ['#8C5308', '#FDF4E6', 4.5, 'light caution text on status bg'],
    ['#B3261E', '#FCECEB', 4.5, 'light error text on status bg'],
    ['#727983', '#FFFFFF', 3.0, 'light control border on surface'],
    ['#727983', '#F7F5F0', 3.0, 'light control border on canvas'],
    ['#16191D', '#FAF8F2', 4.5, 'light primary ink on sky zenith'],
    ['#4B535E', '#FAF8F2', 4.5, 'light secondary ink on sky zenith'],
    ['#B44324', '#FAF8F2', 4.5, 'light accent italic ink on sky zenith'],
    ['#16191D', '#DCEBFB', 4.5, 'light primary ink on sky mid'],
    ['#4B535E', '#DCEBFB', 4.5, 'light secondary ink on sky mid'],
  ];

  const darkPairs: Array<[string, string, number, string]> = [
    ['#F2EFE9', '#111317', 4.5, 'dark primary ink on canvas'],
    ['#F2EFE9', '#191D24', 4.5, 'dark primary ink on surface'],
    ['#B0B7C3', '#111317', 4.5, 'dark secondary ink on canvas'],
    ['#B0B7C3', '#191D24', 4.5, 'dark secondary ink on surface'],
    ['#B0B7C3', '#222730', 4.5, 'dark secondary ink on recessed'],
    ['#111317', '#EA7A57', 4.5, 'dark accent button text'],
    ['#EA7A57', '#191D24', 4.5, 'dark accent link on surface'],
    ['#EA7A57', '#222730', 4.5, 'dark accent on recessed'],
    ['#EA7A57', '#2D211D', 4.5, 'dark accent on active tint'],
    ['#EA7A57', '#252A34', 4.5, 'dark accent on hover surface'],
    ['#F2EFE9', '#172133', 4.5, 'dark primary ink on twilight sky mid'],
    ['#B0B7C3', '#172133', 4.5, 'dark secondary ink on twilight sky mid'],
    ['#EA7A57', '#172133', 4.5, 'dark accent ink on twilight sky mid'],
    ['#5FD39B', '#172B22', 4.5, 'dark success text on status bg'],
    ['#5FD39B', '#191D24', 4.5, 'dark success text on surface'],
    ['#F0B45A', '#2E2414', 4.5, 'dark caution text on status bg'],
    ['#F28B82', '#311B19', 4.5, 'dark error text on status bg'],
    ['#7C8696', '#191D24', 3.0, 'dark control border on surface'],
    ['#7C8696', '#111317', 3.0, 'dark control border on canvas'],
  ];

  for (const [fg, bg, minRatio, label] of [...lightPairs, ...darkPairs]) {
    const ratio = contrastRatio(fg, bg);
    assert.ok(
      ratio >= minRatio,
      `${label} (${fg} on ${bg}) failed: ${ratio.toFixed(2)} < ${minRatio}`,
    );
  }
});
