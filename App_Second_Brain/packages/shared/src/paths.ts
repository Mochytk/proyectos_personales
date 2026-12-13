// Paths stored in a note (audio, transcript, attachments) must stay inside the vault.

const DRIVE = /^[A-Za-z]:/;

export function isSafeVaultPath(path: string): boolean {
  if (path.length === 0 || path.startsWith('/') || path.includes('\\') || DRIVE.test(path))
    return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f]/.test(path)) return false;
  return path.split('/').every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}
