import type { MediaType } from '@media-tracker/shared';

export const TYPE_LABELS: Record<MediaType, string> = {
  movie: 'Película',
  tv_show: 'Serie',
  book: 'Libro',
  video_game: 'Videojuego',
  audiobook: 'Audiolibro',
  board_game: 'Juego de mesa',
  music_album: 'Álbum de música',
  software: 'Software',
  app: 'App',
  event: 'Evento',
  task: 'Tarea',
  note: 'Nota',
};

export const MAIN_TYPES: MediaType[] = ['movie', 'tv_show', 'book', 'video_game'];
export const OTHER_TYPES: MediaType[] = [
  'audiobook',
  'board_game',
  'music_album',
  'software',
  'app',
  'event',
  'task',
  'note',
];
