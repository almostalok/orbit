import type { PlacementStatus } from '@shared/types';

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCompactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

export function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta.toFixed(1)}`;
  if (delta < 0) return delta.toFixed(1);
  return '0.0';
}

export function statusClass(status: PlacementStatus): string {
  switch (status) {
    case 'Available':
      return 'status-available';
    case 'Shortlisted':
      return 'status-shortlisted';
    case 'Higher Studies':
      return 'status-higher';
    case 'Placed':
    default:
      return 'status-placed';
  }
}
