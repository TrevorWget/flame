import { describe, expect, it } from 'vitest';

import { sortData } from './sortData';

const row = (name: string, orderId: number, createdAt: string) => ({
  name,
  orderId,
  createdAt: new Date(createdAt),
});

const names = (rows: { name: string }[]) => rows.map((row) => row.name);

describe('sortData', () => {
  const apps = [
    row('sonarr', 2, '2024-03-01T00:00:00Z'),
    row('Radarr', 10, '2024-01-01T00:00:00Z'),
    row('bazarr', 1, '2024-02-01T00:00:00Z'),
  ];

  it('sorts by name without regard to case and does not mutate the input', () => {
    const sorted = sortData(apps, 'name');

    expect(names(sorted)).toEqual(['bazarr', 'Radarr', 'sonarr']);
    expect(names(apps)).toEqual(['sonarr', 'Radarr', 'bazarr']);
  });

  it('sorts by orderId numerically', () => {
    expect(names(sortData(apps, 'orderId'))).toEqual([
      'bazarr',
      'sonarr',
      'Radarr',
    ]);
  });

  it('sorts by creation time for any other field', () => {
    expect(names(sortData(apps, 'createdAt'))).toEqual([
      'Radarr',
      'bazarr',
      'sonarr',
    ]);
  });
});
