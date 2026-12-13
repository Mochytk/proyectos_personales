import type { Equipment, MuscleGroup } from '@habit-tracker/shared';

// The starting catalogue of docs/catalogo-gym.md. The slugs are part of the sync contract
// (ids are seedId('exercise', slug)): never rename one.
export const EXERCISE_CATALOG: readonly {
  slug: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: Equipment;
}[] = [
  {
    slug: 'barbell-bench-press',
    name: 'Press banca con barra',
    muscleGroup: 'pecho',
    equipment: 'free_weight',
  },
  {
    slug: 'incline-dumbbell-press',
    name: 'Press inclinado con mancuernas',
    muscleGroup: 'pecho',
    equipment: 'free_weight',
  },
  {
    slug: 'machine-chest-press',
    name: 'Press de pecho en máquina',
    muscleGroup: 'pecho',
    equipment: 'machine',
  },
  { slug: 'cable-fly', name: 'Aperturas en polea', muscleGroup: 'pecho', equipment: 'machine' },
  { slug: 'push-up', name: 'Flexiones de brazos', muscleGroup: 'pecho', equipment: 'bodyweight' },
  {
    slug: 'conventional-deadlift',
    name: 'Peso muerto convencional',
    muscleGroup: 'espalda',
    equipment: 'free_weight',
  },
  { slug: 'pull-up', name: 'Dominadas', muscleGroup: 'espalda', equipment: 'bodyweight' },
  { slug: 'lat-pulldown', name: 'Jalón al pecho', muscleGroup: 'espalda', equipment: 'machine' },
  { slug: 'barbell-row', name: 'Remo con barra', muscleGroup: 'espalda', equipment: 'free_weight' },
  {
    slug: 'one-arm-dumbbell-row',
    name: 'Remo con mancuerna a una mano',
    muscleGroup: 'espalda',
    equipment: 'free_weight',
  },
  {
    slug: 'seated-cable-row',
    name: 'Remo sentado en polea',
    muscleGroup: 'espalda',
    equipment: 'machine',
  },
  {
    slug: 'barbell-overhead-press',
    name: 'Press militar con barra',
    muscleGroup: 'hombros',
    equipment: 'free_weight',
  },
  {
    slug: 'dumbbell-shoulder-press',
    name: 'Press de hombros con mancuernas',
    muscleGroup: 'hombros',
    equipment: 'free_weight',
  },
  {
    slug: 'dumbbell-lateral-raise',
    name: 'Elevaciones laterales con mancuernas',
    muscleGroup: 'hombros',
    equipment: 'free_weight',
  },
  {
    slug: 'cable-face-pull',
    name: 'Face pull en polea',
    muscleGroup: 'hombros',
    equipment: 'machine',
  },
  { slug: 'barbell-curl', name: 'Curl con barra', muscleGroup: 'biceps', equipment: 'free_weight' },
  {
    slug: 'dumbbell-hammer-curl',
    name: 'Curl martillo con mancuernas',
    muscleGroup: 'biceps',
    equipment: 'free_weight',
  },
  {
    slug: 'cable-triceps-extension',
    name: 'Extensión de tríceps en polea',
    muscleGroup: 'triceps',
    equipment: 'machine',
  },
  {
    slug: 'parallel-bar-dip',
    name: 'Fondos en paralelas',
    muscleGroup: 'triceps',
    equipment: 'bodyweight',
  },
  {
    slug: 'ez-bar-skull-crusher',
    name: 'Press francés con barra Z',
    muscleGroup: 'triceps',
    equipment: 'free_weight',
  },
  {
    slug: 'barbell-back-squat',
    name: 'Sentadilla con barra',
    muscleGroup: 'cuadriceps',
    equipment: 'free_weight',
  },
  { slug: 'leg-press', name: 'Prensa de piernas', muscleGroup: 'cuadriceps', equipment: 'machine' },
  {
    slug: 'dumbbell-lunge',
    name: 'Zancadas con mancuernas',
    muscleGroup: 'cuadriceps',
    equipment: 'free_weight',
  },
  {
    slug: 'leg-extension',
    name: 'Extensión de cuádriceps',
    muscleGroup: 'cuadriceps',
    equipment: 'machine',
  },
  {
    slug: 'romanian-deadlift',
    name: 'Peso muerto rumano',
    muscleGroup: 'isquiotibiales',
    equipment: 'free_weight',
  },
  {
    slug: 'machine-leg-curl',
    name: 'Curl femoral en máquina',
    muscleGroup: 'isquiotibiales',
    equipment: 'machine',
  },
  {
    slug: 'barbell-hip-thrust',
    name: 'Hip thrust con barra',
    muscleGroup: 'gluteos',
    equipment: 'free_weight',
  },
  {
    slug: 'standing-calf-raise',
    name: 'Elevación de talones de pie',
    muscleGroup: 'pantorrillas',
    equipment: 'machine',
  },
  {
    slug: 'hanging-leg-raise',
    name: 'Elevación de piernas colgado',
    muscleGroup: 'core',
    equipment: 'bodyweight',
  },
  { slug: 'cable-crunch', name: 'Crunch en polea', muscleGroup: 'core', equipment: 'machine' },
];

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  pecho: 'Pecho',
  espalda: 'Espalda',
  hombros: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  cuadriceps: 'Cuádriceps',
  isquiotibiales: 'Isquiotibiales',
  gluteos: 'Glúteos',
  pantorrillas: 'Pantorrillas',
  core: 'Core',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  free_weight: 'Peso libre',
  machine: 'Máquina o polea',
  bodyweight: 'Peso corporal',
};
