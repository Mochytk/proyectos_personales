import type { Item } from '@media-tracker/shared';
import { STATUS_LABELS, TYPE_LABELS } from '../add/mediaTypes';

/** "película, 2021, en curso": the short line that says which item it is. */
export const describeItem = (item: Item) =>
  [TYPE_LABELS[item.type], item.year, STATUS_LABELS[item.status]]
    .filter((part) => part !== undefined)
    .map((part) => String(part).toLowerCase())
    .join(', ');
