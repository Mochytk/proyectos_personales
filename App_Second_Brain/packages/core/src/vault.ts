// The vault: a folder of Markdown notes that is the source of truth (docs/formato-de-nota.md).
// Every path is checked to stay inside the vault, writes are atomic, and metadata updates
// never overwrite a body edited elsewhere (optimistic check on the body checksum).
import { lstat, mkdir, readdir, readFile, realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';

import {
  isSafeVaultPath,
  newUlid,
  type NoteFrontmatter,
  parseFrontmatter,
} from '@second-brain/shared';

import { writeFileAtomic } from './atomic';
import { bodyChecksum } from './checksum';
import { FrontmatterError, joinNote, splitNote } from './frontmatter';
import { toZonedIso } from './time';

export class VaultError extends Error {}
export class ConflictError extends VaultError {}

export interface StoredNote {
  path: string;
  frontmatter: NoteFrontmatter;
  body: string;
  bodyChecksum: string;
  /** The body no longer matches the checksum the app last wrote (HU-8). */
  editedOutside: boolean;
}

export interface NewNote {
  body: string;
  type: NoteFrontmatter['type'];
  title?: string;
  source?: NoteFrontmatter['source'];
  capturedAt?: Date;
}

export interface VerifyProblem {
  path: string;
  kind: 'invalid-frontmatter' | 'duplicate-id' | 'broken-link' | 'missing-file';
  detail: string;
}

const VAULT_SCHEMA = 1;
const FOLDERS = ['inbox', 'notes', 'attachments', '.second-brain'];
const NOTE_FOLDERS = ['inbox', 'notes'];
const MAX_NOTE_BYTES = 5 * 1024 * 1024;
const IMMUTABLE = ['schema', 'id', 'created_at'];

function titleFrom(body: string): string {
  const line = body
    .split('\n')
    .map((text) => text.replace(/^#+\s*/, '').trim())
    .find((text) => text.length > 0);
  if (line === undefined) return 'Sin título';
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
}

function describeIssues(result: {
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}): string {
  const issue = result.error?.issues[0];
  return issue
    ? `${issue.path.map(String).join('.') || 'frontmatter'}: ${issue.message}`
    : 'frontmatter inválido';
}

export class Vault {
  readonly root: string;
  private readonly now: () => Date;

  private constructor(root: string, now: () => Date) {
    this.root = root;
    this.now = now;
  }

  static async open(root: string, options: { now?: () => Date } = {}): Promise<Vault> {
    await mkdir(root, { recursive: true, mode: 0o700 });
    const real = await realpath(root);
    for (const folder of FOLDERS) await mkdir(join(real, folder), { recursive: true, mode: 0o700 });
    const metaPath = join(real, '.second-brain', 'vault.json');
    const now = options.now ?? (() => new Date());
    let meta: unknown;
    try {
      meta = JSON.parse(await readFile(metaPath, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
        throw new VaultError('vault.json no es JSON válido.');
      meta = { schema: VAULT_SCHEMA, created_at: toZonedIso(now()) };
      await writeFileAtomic(metaPath, `${JSON.stringify(meta, null, 2)}\n`);
    }
    if ((meta as { schema?: unknown }).schema !== VAULT_SCHEMA) {
      throw new VaultError('La bóveda usa un formato que esta versión no conoce.');
    }
    return new Vault(real, now);
  }

  /** Absolute path for a vault-relative path, refusing anything that resolves outside the vault. */
  private async inside(relPath: string): Promise<string> {
    if (!isSafeVaultPath(relPath)) throw new VaultError('La ruta sale de la bóveda.');
    const absolute = join(this.root, relPath);
    let real: string;
    try {
      real = await realpath(absolute);
    } catch {
      throw new VaultError(`No existe ${relPath}.`);
    }
    if (!real.startsWith(this.root + sep)) throw new VaultError('La ruta sale de la bóveda.');
    return absolute;
  }

  async createNote(input: NewNote): Promise<StoredNote> {
    const id = newUlid();
    const stamp = toZonedIso(this.now());
    const checksum = bodyChecksum(input.body);
    const parsed = parseFrontmatter({
      schema: 1,
      id,
      title: input.title ?? titleFrom(input.body),
      type: input.type,
      status: 'inbox',
      ...(input.source ? { source: input.source } : {}),
      created_at: stamp,
      captured_at: input.capturedAt ? toZonedIso(input.capturedAt) : stamp,
      updated_at: stamp,
      processed_by: 'manual',
      checksum,
    });
    if (!parsed.success) throw new VaultError(describeIssues(parsed));
    const path = `inbox/${id}.md`;
    await writeFileAtomic(join(this.root, path), joinNote(parsed.data, input.body));
    return {
      path,
      frontmatter: parsed.data,
      body: input.body,
      bodyChecksum: checksum,
      editedOutside: false,
    };
  }

  private async readRaw(
    relPath: string,
  ): Promise<{ absolute: string; data: Record<string, unknown>; body: string }> {
    const absolute = await this.inside(relPath);
    const info = await lstat(absolute);
    if (info.isSymbolicLink()) throw new VaultError('Las notas no pueden ser enlaces simbólicos.');
    if (info.size > MAX_NOTE_BYTES) throw new VaultError('La nota es demasiado grande.');
    try {
      return { absolute, ...splitNote(await readFile(absolute, 'utf8')) };
    } catch (error) {
      if (error instanceof FrontmatterError) throw new VaultError(error.message);
      throw error;
    }
  }

  async readNote(relPath: string): Promise<StoredNote> {
    const { data, body } = await this.readRaw(relPath);
    const parsed = parseFrontmatter(data);
    if (!parsed.success) throw new VaultError(describeIssues(parsed));
    const checksum = bodyChecksum(body);
    return {
      path: relPath,
      frontmatter: parsed.data,
      body,
      bodyChecksum: checksum,
      editedOutside: parsed.data.checksum !== undefined && parsed.data.checksum !== checksum,
    };
  }

  /**
   * Changes metadata only if the body still has the checksum the caller read; otherwise
   * throws ConflictError and leaves the file untouched.
   */
  async updateFrontmatter(
    relPath: string,
    changes: Record<string, unknown>,
    expectedBodyChecksum: string,
  ): Promise<StoredNote> {
    const blocked = IMMUTABLE.filter((key) => key in changes);
    if (blocked.length > 0) throw new VaultError(`No se puede cambiar: ${blocked.join(', ')}.`);
    const { absolute, data, body } = await this.readRaw(relPath);
    const checksum = bodyChecksum(body);
    if (checksum !== expectedBodyChecksum) {
      throw new ConflictError(
        'La nota cambió desde que se leyó; vuelve a leerla antes de modificarla.',
      );
    }
    const parsed = parseFrontmatter({
      ...data,
      ...changes,
      updated_at: toZonedIso(this.now()),
      checksum,
    });
    if (!parsed.success) throw new VaultError(describeIssues(parsed));
    await writeFileAtomic(absolute, joinNote(parsed.data, body));
    return {
      path: relPath,
      frontmatter: parsed.data,
      body,
      bodyChecksum: checksum,
      editedOutside: false,
    };
  }

  /** Markdown files under inbox/ and notes/, without hidden files or symlinks. */
  async listNotePaths(): Promise<string[]> {
    const found: string[] = [];
    const walk = async (relDir: string): Promise<void> => {
      for (const entry of await readdir(join(this.root, relDir), { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
        const relPath = `${relDir}/${entry.name}`;
        if (entry.isDirectory()) await walk(relPath);
        else if (entry.isFile() && entry.name.endsWith('.md')) found.push(relPath);
      }
    };
    for (const folder of NOTE_FOLDERS) await walk(folder);
    return found.sort();
  }

  /** Checks the whole vault (RF-9.2) without changing anything. */
  async verify(): Promise<{ notes: number; problems: VerifyProblem[] }> {
    const paths = await this.listNotePaths();
    const problems: VerifyProblem[] = [];
    const owners = new Map<string, string>();
    const valid: StoredNote[] = [];
    for (const path of paths) {
      try {
        const note = await this.readNote(path);
        const owner = owners.get(note.frontmatter.id);
        if (owner !== undefined) {
          problems.push({ path, kind: 'duplicate-id', detail: `Mismo id que ${owner}.` });
          continue;
        }
        owners.set(note.frontmatter.id, path);
        valid.push(note);
      } catch (error) {
        if (!(error instanceof VaultError)) throw error;
        problems.push({ path, kind: 'invalid-frontmatter', detail: error.message });
      }
    }
    for (const note of valid) {
      const broken = note.frontmatter.links.filter((id) => !owners.has(id));
      if (broken.length > 0)
        problems.push({ path: note.path, kind: 'broken-link', detail: broken.join(', ') });
      const files = [note.frontmatter.audio, note.frontmatter.transcript].filter(
        (f): f is string => f !== undefined,
      );
      const missing: string[] = [];
      for (const file of files) {
        try {
          await this.inside(file);
        } catch {
          missing.push(file);
        }
      }
      if (missing.length > 0)
        problems.push({ path: note.path, kind: 'missing-file', detail: missing.join(', ') });
    }
    return { notes: paths.length, problems };
  }
}
