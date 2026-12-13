import {
  applyItemUpdate,
  clampProgress,
  PAGE_STEP,
  PERCENT_STEP,
  type Item,
} from '@media-tracker/shared';
import type { MediaDb } from '../db/db';
import { putRow } from '../db/repo';

// Reads the row and writes it back in ONE transaction, so two quick taps queue up and each one
// starts from what the previous one saved: nothing is lost and nothing is counted twice.
// applyItemUpdate keeps `completedAt` in step with `status`.
export function updateItem(
  db: MediaDb,
  id: string,
  change: Partial<Item> | ((item: Item) => Partial<Item>),
): Promise<Item> {
  return db.transaction('rw', db.items, db.outbox, async () => {
    const item = await db.items.get(id);
    if (!item || item.deletedAt !== undefined) throw new Error(`item not found: ${id}`);
    const updates = typeof change === 'function' ? change(item) : change;
    return putRow(db, 'items', applyItemUpdate(item, updates, Date.now()));
  });
}

/** What the counter counts up to: 100 for percentages, else the total (0 when unknown). */
export const counterTotal = (item: Item): number =>
  item.checkpointType === 'percentage' ? 100 : (item.totalCheckpoints ?? 0);

/** How much one tap of the quick action moves the counter. */
export const stepOf = (item: Item): number =>
  item.checkpointType === 'pages'
    ? PAGE_STEP
    : item.checkpointType === 'percentage'
      ? PERCENT_STEP
      : 1;

/** Text of the quick action: "+1", "+10 páginas", "+10 %". */
export function stepLabel(item: Item): string {
  const step = stepOf(item);
  const unit =
    item.checkpointType === 'pages' ? ' páginas' : item.checkpointType === 'percentage' ? ' %' : '';
  return `+${String(step)}${unit}`;
}

// Moves the counter and takes status and progress along: reaching the total finishes the item,
// moving off zero starts it, and going back from the total reopens it.
export function moveCounter(
  db: MediaDb,
  id: string,
  to: (current: number) => number,
): Promise<Item> {
  return updateItem(db, id, (item) => {
    const total = counterTotal(item);
    const current = clampProgress(to(item.currentCheckpoint ?? 0), 0, total);
    const status =
      total > 0 && current >= total
        ? 'completed'
        : current > 0 && item.status !== 'in_progress'
          ? 'in_progress'
          : item.status;
    return {
      currentCheckpoint: current,
      progress: total > 0 ? current / total : 0,
      status,
    };
  });
}

export const stepCounter = (db: MediaDb, id: string, delta: number) =>
  moveCounter(db, id, (current) => current + delta);
