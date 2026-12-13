import { mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { writeFileAtomic } from './atomic';

async function scratch() {
  return mkdtemp(join(tmpdir(), 'sb-atomic-'));
}

describe('writeFileAtomic', () => {
  it('writes the content and leaves no temporary file behind', async () => {
    const dir = await scratch();
    await writeFileAtomic(join(dir, 'nota.md'), 'hola');
    expect(await readFile(join(dir, 'nota.md'), 'utf8')).toBe('hola');
    expect(await readdir(dir)).toEqual(['nota.md']);
  });

  it('replaces an existing file', async () => {
    const dir = await scratch();
    await writeFile(join(dir, 'nota.md'), 'viejo');
    await writeFileAtomic(join(dir, 'nota.md'), 'nuevo');
    expect(await readFile(join(dir, 'nota.md'), 'utf8')).toBe('nuevo');
  });

  it('keeps the old content and cleans up when the write fails before the rename', async () => {
    const dir = await scratch();
    await writeFile(join(dir, 'nota.md'), 'viejo');
    const failing = writeFileAtomic(join(dir, 'nota.md'), 'nuevo', {
      beforeRename: () => Promise.reject(new Error('corte de luz simulado')),
    });
    await expect(failing).rejects.toThrow('corte de luz simulado');
    expect(await readFile(join(dir, 'nota.md'), 'utf8')).toBe('viejo');
    expect(await readdir(dir)).toEqual(['nota.md']);
  });

  it('creates new files readable only by their owner', async () => {
    const dir = await scratch();
    await writeFileAtomic(join(dir, 'nota.md'), 'privado');
    expect((await stat(join(dir, 'nota.md'))).mode & 0o777).toBe(0o600);
  });
});
