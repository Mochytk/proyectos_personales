import { resolveStyle, STYLES, type Settings, type StyleSetting } from '@media-tracker/shared';
import { useState } from 'react';
import { useToday } from '../app/useToday';
import { useDb } from '../db/DatabaseProvider';
import { repos } from '../db/repo';
import { Progress, ProgressBar, type ProgressUnit } from '../ui/Progress';
import { BackupSection } from './BackupSection';
import { useSettings } from './useSettings';

const STYLE_LABELS: Record<(typeof STYLES)[number], string> = {
  estante: 'Estante',
  fotograma: 'Fotograma',
  portada: 'Portada',
};

const STYLE_CHOICES: { value: StyleSetting; label: string }[] = [
  ...STYLES.map((value) => ({ value, label: STYLE_LABELS[value] })),
  { value: 'rotate', label: 'Rotar cada semana' },
];

const SECTIONS = [
  { key: 'showEnjoying', label: 'Disfrutando' },
  { key: 'showPlanner', label: 'Planificador' },
  { key: 'showLogbook', label: 'Bitácora' },
] as const;

// Sample units (synthetic) so the chosen style can be seen right here.
const COVERS = ['#A3282B', '#B98A2E', '#D0652B', '#6E5A3A', '#3F4560', '#2F6E8E', '#8C1C13'];
const SAMPLE: ProgressUnit[] = COVERS.map((color, i) => ({
  state: i < 4 ? 'done' : i === 4 ? 'now' : 'todo',
  ...(i === 4 ? { fraction: 0.62 } : {}),
  color,
}));

// Every change is saved as soon as it is made; there is no "Guardar".
export function SettingsScreen() {
  const db = useDb();
  const settings = useSettings();
  const today = useToday();
  const [failed, setFailed] = useState(false);

  const save = (patch: Partial<Settings>) => {
    setFailed(false);
    repos(db)
      .settings.update(patch)
      .catch(() => {
        setFailed(true);
      });
  };

  return (
    <>
      <h1 className="page-title">Ajustes</h1>
      {failed && (
        <p className="problem" role="alert">
          No pudimos guardar el cambio. Intenta de nuevo.
        </p>
      )}

      <fieldset className="field">
        <legend>Estilo</legend>
        {STYLE_CHOICES.map((choice) => (
          <label key={choice.value} className="choice">
            <input
              type="radio"
              name="style"
              value={choice.value}
              checked={settings.style === choice.value}
              onChange={() => {
                save({ style: choice.value });
              }}
            />
            {choice.label}
          </label>
        ))}
        {settings.style === 'rotate' && (
          <p className="muted" role="status">
            Esta semana: {STYLE_LABELS[resolveStyle('rotate', today)]}. Cambia cada lunes.
          </p>
        )}
      </fieldset>

      <div className="card">
        <h2 className="section-title">Así se ve el progreso</h2>
        <Progress units={SAMPLE} />
        <ProgressBar fraction={0.62} label="Página 470 de 757" color="#A3282B" />
      </div>

      <fieldset className="field">
        <legend>Pestañas visibles</legend>
        {SECTIONS.map(({ key, label }) => (
          <label key={key} className="choice">
            <input
              type="checkbox"
              checked={settings[key]}
              onChange={(event) => {
                save({ [key]: event.target.checked });
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <BackupSection />
    </>
  );
}
