import { progressText, usesCounter, type Item } from '@media-tracker/shared';
import type { CSSProperties } from 'react';

export interface ProgressUnit {
  state: 'done' | 'now' | 'todo';
  /** How much of the current unit is filled, 0 to 1. */
  fraction?: number;
  /** Cover colour, used by the `portada` style. */
  color?: string;
}

// Past this many units they stop fanning out and become thumbnails (ADR 0010 `.eps`).
const FAN_LIMIT = 8;

const count = (units: ProgressUnit[], state: ProgressUnit['state']) =>
  units.filter((u) => u.state === state).length;

// One drawing for all three styles: the CSS of the active style decides how it looks.
export function Progress({ units }: { units: ProgressUnit[] }) {
  const label = `${String(count(units, 'done'))} terminados, ${String(count(units, 'now'))} en curso, ${String(count(units, 'todo'))} pendientes`;
  return (
    <div className={units.length > FAN_LIMIT ? 'units eps' : 'units'} role="img" aria-label={label}>
      {units.map((unit, i) => (
        <span
          key={i}
          className={`u ${unit.state}`}
          style={
            {
              // Spines of slightly different heights, always the same for the same position.
              '--h': 0.86 + ((i * 37) % 15) / 100,
              '--f': unit.state === 'done' ? 1 : (unit.fraction ?? 0),
              '--c': unit.color ?? 'var(--p-accent)',
            } as CSSProperties
          }
        >
          <b>{i + 1}</b>
        </span>
      ))}
    </div>
  );
}

// Pages, percentages and long series: a single continuous bar.
export function ProgressBar({
  fraction,
  label,
  color,
}: {
  fraction: number;
  label: string;
  color?: string;
}) {
  const f = Math.min(1, Math.max(0, fraction));
  return (
    <div
      className="bar"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(f * 100)}
      style={{ '--f': f, '--c': color ?? 'var(--p-accent)' } as CSSProperties}
    >
      <i />
    </div>
  );
}

// A stable colour per item, so its cover looks the same on every device (ADR 0010).
export function coverColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `hsl(${String(hash % 360)} 42% 36%)`;
}

// The progress of an item, with its text from `progressText`: one unit per step up to 40,
// a continuous bar for pages, percentages and longer runs.
export function ItemProgress({ item }: { item: Item }) {
  const text = progressText(item);
  const color = coverColor(item.id);
  const total = item.checkpointType === 'percentage' ? 100 : (item.totalCheckpoints ?? 0);
  const current = item.currentCheckpoint ?? 0;

  let drawing;
  if (total <= 0 || usesCounter(item.checkpointType, total)) {
    const fraction = total > 0 ? current / total : item.progress;
    drawing = <ProgressBar fraction={fraction} label={text ?? 'Progreso'} color={color} />;
  } else {
    const done = Math.min(total, Math.floor(current));
    const units: ProgressUnit[] = Array.from({ length: total }, (_, i) => ({
      state: i < done ? 'done' : i === done && item.status === 'in_progress' ? 'now' : 'todo',
      fraction: i === done ? current - done : 0,
      color,
    }));
    drawing = <Progress units={units} />;
  }
  return (
    <div className="item-progress">
      {drawing}
      {text ? <span className="muted">{text}</span> : null}
    </div>
  );
}
