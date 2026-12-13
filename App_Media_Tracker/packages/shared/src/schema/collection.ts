import { z } from 'zod';
import { commonColumns, ExternalKeys } from './common';
import { MediaType } from './item';

export const Collection = z.object({
  ...commonColumns,
  name: z.string().min(1).max(300),
  normalizedName: z.string().max(300),
  kind: z.union([MediaType, z.literal('mixed')]),
  description: z.string().max(10_000).optional(),
  externalKeys: ExternalKeys,
  /** How many works the saga has (ADR 0007). */
  plannedCount: z.number().int().positive().optional(),
});
export type Collection = z.infer<typeof Collection>;

export const CollectionEntry = z.object({
  ...commonColumns,
  collectionId: z.uuid(),
  childKind: z.enum(['item', 'collection']),
  childId: z.uuid(),
  position: z.number().optional(),
});
export type CollectionEntry = z.infer<typeof CollectionEntry>;

export const DuplicateDismissal = z
  .object({
    ...commonColumns,
    entityKind: z.enum(['item', 'collection']),
    aId: z.uuid(),
    bId: z.uuid(),
  })
  .refine((d) => d.aId < d.bId, { message: 'aId must be lower than bId' });
export type DuplicateDismissal = z.infer<typeof DuplicateDismissal>;
