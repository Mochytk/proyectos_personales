import { z } from 'zod';
import { commonColumns, ExternalKeys } from './common';

export const MEDIA_TYPES = [
  'software',
  'task',
  'movie',
  'tv_show',
  'book',
  'audiobook',
  'video_game',
  'board_game',
  'music_album',
  'app',
  'event',
  'note',
] as const;
export const STATUSES = ['unstarted', 'in_progress', 'completed', 'abandoned'] as const;

export const MediaType = z.enum(MEDIA_TYPES);
export const Status = z.enum(STATUSES);
export type MediaType = z.infer<typeof MediaType>;
export type Status = z.infer<typeof Status>;

export const NextEpisode = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  season: z.number().int(),
  episode: z.number().int(),
});

export const Item = z.object({
  ...commonColumns,
  title: z.string().min(1).max(300),
  subtitle: z.string().max(300).optional(),
  normalizedTitle: z.string().max(300),
  type: MediaType,
  status: Status,
  progress: z.number().min(0).max(1),
  checkpointType: z.enum(['episodes', 'pages', 'chapters', 'levels', 'percentage']).optional(),
  currentCheckpoint: z.number().nonnegative().optional(),
  totalCheckpoints: z.number().nonnegative().optional(),
  seasons: z.array(z.number().int().positive()).max(200).optional(),
  nextEpisode: NextEpisode.optional(),
  rating: z.number().int().min(1).max(5).optional(),
  tags: z.array(z.string().max(100)).max(100).default([]),
  notes: z.string().max(10_000).optional(),
  dueDate: z.number().optional(),
  dueHasTime: z.boolean().optional(),
  remind: z.boolean().optional(),
  notifiedAt: z.number().optional(),
  completedAt: z.number().optional(),
  externalKeys: ExternalKeys,
  posterUrl: z.string().max(2000).optional(),
  overview: z.string().max(10_000).optional(),
  releaseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  year: z.number().int().optional(),
  sagaSuggestionDismissed: z.array(z.string().max(100)).max(100).optional(),
});
export type Item = z.infer<typeof Item>;
