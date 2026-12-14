interface RoutineRef {
  id: string;
  sortOrder: number;
  archivedAt: string | null;
  deletedAt: string | null;
}

interface SessionRef {
  routineId: string | null;
  endedAt: string | null;
}

// Full body A/B without fixed days (docs/catalogo-gym.md): the next session is the routine
// after the one last finished, in the list's order, wrapping around.
export function suggestNextRoutine(routines: RoutineRef[], sessions: SessionRef[]): string | null {
  const active = routines
    .filter((routine) => routine.archivedAt === null && routine.deletedAt === null)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const first = active[0];
  if (first === undefined) return null;

  let last: SessionRef | undefined;
  for (const session of sessions) {
    if (session.endedAt === null || session.routineId === null) continue;
    if (last === undefined || session.endedAt > (last.endedAt ?? '')) last = session;
  }
  const index = active.findIndex((routine) => routine.id === last?.routineId);
  if (index === -1) return first.id;
  return (active[(index + 1) % active.length] ?? first).id;
}
