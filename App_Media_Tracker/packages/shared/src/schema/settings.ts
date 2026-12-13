import { z } from 'zod';
import { commonColumns } from './common';

export const STYLES = ['estante', 'fotograma', 'portada'] as const;
export const StyleSetting = z.enum([...STYLES, 'rotate']);
export type StyleSetting = z.infer<typeof StyleSetting>;

// API keys are Worker secrets now (ADR 0005): they are not part of the schema.
export const Settings = z.object({
  ...commonColumns,
  style: StyleSetting.default('rotate'),
  showEnjoying: z.boolean().default(true),
  showPlanner: z.boolean().default(true),
  showLogbook: z.boolean().default(true),
  pileLayoutStyle: z.enum(['simple_list', 'large_grid']).optional(),
  pileItemShape: z.enum(['short', 'square', 'tall']).optional(),
});
export type Settings = z.infer<typeof Settings>;
