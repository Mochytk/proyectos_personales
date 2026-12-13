import { z } from 'zod';

/** Columns every synced table has. Dates are milliseconds UTC (ADR 0006). */
export const commonColumns = {
  id: z.uuid(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  deletedAt: z.number().int().nonnegative().optional(),
};

export const ExternalKeys = z.array(z.string().max(100)).max(50).default([]);
