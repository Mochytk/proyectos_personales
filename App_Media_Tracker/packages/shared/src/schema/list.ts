import { z } from 'zod';
import { commonColumns } from './common';
import { MediaType, Status } from './item';

export const SmartFilters = z.object({
  types: z.array(MediaType).optional(),
  /** Unset means everything except finished items. */
  statuses: z.array(Status).optional(),
  minRating: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string()).max(20).optional(),
  staleDays: z.number().int().min(1).max(3650).optional(),
});
export type SmartFilters = z.infer<typeof SmartFilters>;

export const List = z.object({
  ...commonColumns,
  name: z.string().min(1).max(300),
  isPinned: z.boolean(),
  type: z.enum(['todo', 'collection']),
  layoutStyle: z.enum(['simple_list', 'large_grid', 'medium_grid', 'small_grid']).optional(),
  itemShape: z.enum(['short', 'square', 'medium', 'tall', 'wide']).optional(),
  sortOrder: z.enum(['new_old', 'old_new', 'a_z', 'z_a']).optional(),
  isSmartList: z.boolean().optional(),
  smartFilters: SmartFilters.optional(),
});
export type List = z.infer<typeof List>;

export const ListEntry = z.object({
  ...commonColumns,
  listId: z.uuid(),
  itemId: z.uuid(),
  position: z.number().optional(),
});
export type ListEntry = z.infer<typeof ListEntry>;
