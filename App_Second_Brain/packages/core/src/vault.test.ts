import { mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { joinNote, splitNote } from './frontmatter';
import { ConflictError, Vault, VaultError } from './vault';

const NOW = new Date('2026-12-13T12:00:00Z');

async function newVault() {
  const root = await mkdtemp(join(tmpdir(), 'sb-vault-'));
  return { root, vault: await Vault.open(root, { now: () => NOW }) };
}

describe('Vault', () => {
  it('creates the folder layout and its version file', async () => {
    const { root } = await newVault();
    const meta = JSON.parse(await readFile(join(root, '.second-brain', 'vault.json'), 'utf8')) as {
      schema: number;
    };
    expect(meta.schema).toBe(1);
    await expect(Vault.open(root)).resolves.toBeInstanceOf(Vault);
  });

  it('refuses a vault written by a newer format version', async () => {
    const { root } = await newVault();
    await writeFile(join(root, '.second-brain', 'vault.json'), '{"schema": 2}');
    await expect(Vault.open(root)).rejects.toThrow(VaultError);
  });

  it('creates an inbox note with a valid frontmatter and a matching checksum', async () => {
    const { root, vault } = await newVault();
    const note = await vault.createNote({
      body: 'Llevar alargador a la feria.\nY stickers.',
      type: 'idea',
    });
    expect(note.path).toBe(`inbox/${note.frontmatter.id}.md`);
    expect(note.frontmatter).toMatchObject({
      title: 'Llevar alargador a la feria.',
      status: 'inbox',
      type: 'idea',
      created_at: '2026-12-13T09:00:00-03:00',
    });
    const { data, body } = splitNote(await readFile(join(root, note.path), 'utf8'));
    expect(body).toBe('Llevar alargador a la feria.\nY stickers.');
    expect(data.checksum).toBe(note.frontmatter.checksum);
  });

  it('reads a note back and notices edits made outside the app', async () => {
    const { root, vault } = await newVault();
    const note = await vault.createNote({ body: 'original', type: 'note' });
    expect((await vault.readNote(note.path)).editedOutside).toBe(false);
    const { data } = splitNote(await readFile(join(root, note.path), 'utf8'));
    await writeFile(join(root, note.path), joinNote(data, 'editada en Obsidian'));
    const reread = await vault.readNote(note.path);
    expect(reread.body).toBe('editada en Obsidian');
    expect(reread.editedOutside).toBe(true);
  });

  it('updates metadata only when the body has not changed since it was read', async () => {
    const { root, vault } = await newVault();
    const note = await vault.createNote({ body: 'texto', type: 'note' });
    const updated = await vault.updateFrontmatter(
      note.path,
      { title: 'Nuevo título', tags: ['feria'] },
      note.bodyChecksum,
    );
    expect(updated.frontmatter).toMatchObject({ title: 'Nuevo título', tags: ['feria'] });

    const { data } = splitNote(await readFile(join(root, note.path), 'utf8'));
    await writeFile(join(root, note.path), joinNote(data, 'cambió por fuera'));
    await expect(
      vault.updateFrontmatter(note.path, { title: 'Otro' }, note.bodyChecksum),
    ).rejects.toThrow(ConflictError);
    expect((await vault.readNote(note.path)).frontmatter.title).toBe('Nuevo título');
  });

  it('keeps fields added by other editors when it rewrites a note', async () => {
    const { root, vault } = await newVault();
    const note = await vault.createNote({ body: 'x', type: 'note' });
    const { data, body } = splitNote(await readFile(join(root, note.path), 'utf8'));
    await writeFile(join(root, note.path), joinNote({ ...data, aliases: ['feria'] }, body));
    await vault.updateFrontmatter(note.path, { title: 'T' }, note.bodyChecksum);
    expect(splitNote(await readFile(join(root, note.path), 'utf8')).data.aliases).toEqual([
      'feria',
    ]);
  });

  it('rejects updates that would make the frontmatter invalid', async () => {
    const { vault } = await newVault();
    const note = await vault.createNote({ body: 'x', type: 'note' });
    await expect(
      vault.updateFrontmatter(note.path, { status: 'borrada' }, note.bodyChecksum),
    ).rejects.toThrow(VaultError);
  });

  it('refuses paths that leave the vault, including through a symlink', async () => {
    const { root, vault } = await newVault();
    await expect(vault.readNote('../fuera.md')).rejects.toThrow(VaultError);
    const outside = await mkdtemp(join(tmpdir(), 'sb-outside-'));
    await writeFile(join(outside, 'secreto.md'), '---\ntitle: x\n---\n');
    await symlink(join(outside, 'secreto.md'), join(root, 'inbox', 'enlace.md'));
    await expect(vault.readNote('inbox/enlace.md')).rejects.toThrow(VaultError);
  });

  it('lists notes in inbox and notes, skipping hidden files and symlinks', async () => {
    const { root, vault } = await newVault();
    const a = await vault.createNote({ body: 'a', type: 'note' });
    await mkdir(join(root, 'notes', '2026', '12'), { recursive: true });
    await writeFile(join(root, 'notes', '2026', '12', 'b.md'), 'sin frontmatter');
    await writeFile(join(root, 'inbox', '.oculto.md'), 'x');
    await symlink(join(root, a.path), join(root, 'inbox', 'enlace.md'));
    expect((await vault.listNotePaths()).sort()).toEqual([a.path, 'notes/2026/12/b.md'].sort());
  });

  it('verify reports invalid frontmatter, duplicate ids, broken links and missing audio', async () => {
    const { root, vault } = await newVault();
    const a = await vault.createNote({ body: 'a', type: 'note' });
    const raw = await readFile(join(root, a.path), 'utf8');
    await writeFile(join(root, 'inbox', 'copia.md'), raw);
    await writeFile(join(root, 'inbox', 'rota.md'), '---\ntitle: [\n---\n');
    const b = await vault.createNote({ body: 'b', type: 'voice' });
    await vault.updateFrontmatter(
      b.path,
      { links: ['01K8ZQ3M5V7X9B1D3F5H7K9M2P'], audio: 'attachments/2026/12/no-existe.m4a' },
      b.bodyChecksum,
    );
    const report = await vault.verify();
    expect(report.notes).toBe(4);
    expect(report.problems.map((p) => `${p.kind}:${p.path}`).sort()).toEqual(
      [
        'duplicate-id:inbox/copia.md',
        'invalid-frontmatter:inbox/rota.md',
        `broken-link:${b.path}`,
        `missing-file:${b.path}`,
      ].sort(),
    );
  });
});
