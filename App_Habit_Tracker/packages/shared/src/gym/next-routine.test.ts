import { describe, expect, it } from 'vitest';
import { suggestNextRoutine } from './next-routine';

const routine = (id: string, sortOrder: number, extra: object = {}) => ({
  id,
  sortOrder,
  archivedAt: null,
  deletedAt: null,
  ...extra,
});
const routines = [routine('b', 1), routine('a', 0)];
const finished = (routineId: string | null, endedAt: string) => ({ routineId, endedAt });

describe('suggestNextRoutine', () => {
  it('starts with the first routine when there are no sessions', () => {
    expect(suggestNextRoutine(routines, [])).toBe('a');
  });

  it('alternates A and B', () => {
    expect(suggestNextRoutine(routines, [finished('a', '2026-12-14T21:00:00Z')])).toBe('b');
    expect(
      suggestNextRoutine(routines, [
        finished('a', '2026-12-14T21:00:00Z'),
        finished('b', '2026-12-16T21:00:00Z'),
      ]),
    ).toBe('a');
  });

  it('ignores sessions in progress and sessions without a routine', () => {
    const sessions = [
      finished('a', '2026-12-14T21:00:00Z'),
      { routineId: 'b', endedAt: null },
      finished(null, '2026-12-15T21:00:00Z'),
    ];
    expect(suggestNextRoutine(routines, sessions)).toBe('b');
  });

  it('skips archived and deleted routines', () => {
    const list = [
      routine('a', 0),
      routine('b', 1, { archivedAt: '2026-12-01T00:00:00Z' }),
      routine('c', 2),
    ];
    expect(suggestNextRoutine(list, [finished('a', '2026-12-14T21:00:00Z')])).toBe('c');
    expect(
      suggestNextRoutine([routine('a', 0, { deletedAt: '2026-12-01T00:00:00Z' })], []),
    ).toBeNull();
  });
});
