import { Item } from '@media-tracker/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { coverColor, ItemProgress, Progress, ProgressBar } from './Progress';

const item = (fields: Record<string, unknown>) =>
  Item.parse({
    id: crypto.randomUUID(),
    createdAt: 0,
    updatedAt: 0,
    title: 'Libro de prueba',
    normalizedTitle: 'libro de prueba',
    type: 'book',
    status: 'in_progress',
    progress: 0,
    ...fields,
  });

describe.each(['estante', 'fotograma', 'portada'])('Progress in %s', (style) => {
  const setStyle = () => {
    document.documentElement.dataset.style = style;
  };

  it('draws one unit per step and describes them', () => {
    setStyle();
    render(
      <Progress
        units={[
          { state: 'done' },
          { state: 'done' },
          { state: 'now', fraction: 0.5 },
          { state: 'todo' },
        ]}
      />,
    );
    const group = screen.getByRole('img', { name: '2 terminados, 1 en curso, 1 pendientes' });
    expect(group.querySelectorAll('.u')).toHaveLength(4);
    expect(group.querySelector('.u.now')).not.toBeNull();
  });

  it('shows a book by pages as a continuous bar with its text', () => {
    setStyle();
    render(
      <ItemProgress
        item={item({ checkpointType: 'pages', currentCheckpoint: 212, totalCheckpoints: 476 })}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Página 212 de 476' });
    expect(bar.getAttribute('aria-valuenow')).toBe('45');
    expect(screen.getByText('Página 212 de 476')).toBeTruthy();
  });

  it('shows a short series with one unit per episode', () => {
    setStyle();
    render(
      <ItemProgress
        item={item({
          type: 'tv_show',
          checkpointType: 'episodes',
          currentCheckpoint: 3,
          totalCheckpoints: 10,
        })}
      />,
    );
    expect(
      screen.getByRole('img', { name: '3 terminados, 1 en curso, 6 pendientes' }),
    ).toBeTruthy();
  });
});

describe('ItemProgress limits', () => {
  it('uses units up to 40 steps and a bar beyond', () => {
    const base = { type: 'tv_show', checkpointType: 'episodes', currentCheckpoint: 1 };
    const { unmount } = render(<ItemProgress item={item({ ...base, totalCheckpoints: 40 })} />);
    expect(screen.getByRole('img').querySelectorAll('.u')).toHaveLength(40);
    unmount();
    render(<ItemProgress item={item({ ...base, totalCheckpoints: 41 })} />);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('shows a percentage as a bar', () => {
    render(<ItemProgress item={item({ checkpointType: 'percentage', currentCheckpoint: 45 })} />);
    expect(
      screen.getByRole('progressbar', { name: '45% Completado' }).getAttribute('aria-valuenow'),
    ).toBe('45');
  });

  it('leaves all units pending until the item is started', () => {
    render(
      <ItemProgress
        item={item({ status: 'unstarted', checkpointType: 'episodes', totalCheckpoints: 3 })}
      />,
    );
    expect(
      screen.getByRole('img', { name: '0 terminados, 0 en curso, 3 pendientes' }),
    ).toBeTruthy();
  });

  it('keeps a bar fraction between 0 and 1', () => {
    render(<ProgressBar fraction={4} label="Mucho" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });
});

it('gives the same cover colour to the same id', () => {
  expect(coverColor('a')).toBe(coverColor('a'));
  expect(coverColor('a')).not.toBe(coverColor('b'));
});
