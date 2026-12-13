import {
  buildImportPlan,
  exportBackup,
  importBackup,
  importSyncFile,
  MAX_FILE_BYTES,
  SYNC_FORMAT,
  type Dataset,
  type ImportIssue,
  type ImportPlan,
  type PossibleDuplicate,
} from '@media-tracker/shared';
import { useState, type ChangeEvent } from 'react';
import { useDb } from '../db/DatabaseProvider';
import { readDataset } from '../db/dataset';
import { applyImportPlan } from '../db/importPlan';
import { formatDate } from '../ui/dates';
import './backup.css';

const TABLE_LABELS: Record<keyof Dataset, string> = {
  items: 'Elementos',
  lists: 'Listas',
  listEntries: 'Elementos de listas',
  collections: 'Sagas',
  collectionEntries: 'Elementos de sagas',
  duplicateDismissals: 'Duplicados descartados',
  settings: 'Ajustes',
};
const COUNTED = [
  ['items', 'Elementos'],
  ['lists', 'Listas'],
  ['collections', 'Sagas'],
] as const;
const MATCH_LABELS = {
  strong: 'mismo identificador externo',
  probable: 'mismo tipo y título',
} as const;
const SHOWN_ISSUES = 20;
const SHOWN_DUPLICATES = 50;

interface Preview {
  kind: 'el respaldo' | 'el archivo de sincronización';
  plan: ImportPlan;
  issues: ImportIssue[];
  duplicates: { incoming: string; existing: string; level: PossibleDuplicate['level'] }[];
}

// Rows that would be written (new or newer), across every table.
const changes = (plan: ImportPlan) =>
  [plan.add, plan.update].reduce(
    (sum, part) =>
      sum +
      Object.values(part).reduce<number>(
        (n, rows) => n + (Array.isArray(rows) ? rows.length : 0),
        0,
      ) +
      (part.settings ? 1 : 0),
    0,
  );

function isSyncFile(text: string): boolean {
  try {
    return (JSON.parse(text) as { format?: unknown } | null)?.format === SYNC_FORMAT;
  } catch {
    return false;
  }
}

// Downloads `text` as a file through a Blob URL, which is revoked afterwards.
function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once: some browsers (Safari) have not started reading the Blob yet.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function BackupSection() {
  const db = useDb();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  const [exportFailed, setExportFailed] = useState(false);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setPreview(undefined);
    setError(undefined);
    setDone(undefined);
    setBusy(true);
    try {
      if (file.size > MAX_FILE_BYTES) {
        throw new Error('El archivo pesa más de 20 MB. No parece un respaldo de Media Tracker.');
      }
      // Read in the browser; nothing leaves the device.
      const text = await file.text();
      const sync = isSyncFile(text);
      const { data, issues } = await (sync ? importSyncFile : importBackup)(text, Date.now());
      const current = await readDataset(db, { deleted: true });
      const plan = buildImportPlan(current, data);
      const titles = new Map([...current.items, ...plan.add.items].map((i) => [i.id, i.title]));
      setPreview({
        kind: sync ? 'el archivo de sincronización' : 'el respaldo',
        plan,
        issues,
        duplicates: plan.possibleDuplicates.map((d) => ({
          incoming: titles.get(d.incomingId) ?? '',
          existing: titles.get(d.existingId) ?? '',
          level: d.level,
        })),
      });
    } catch (e) {
      // The importer's own errors are already in Spanish.
      setError(e instanceof Error ? e.message : 'No pudimos leer el archivo.');
    } finally {
      setBusy(false);
      // So choosing the same file again fires a change.
      input.value = '';
    }
  };

  const apply = () => {
    if (!preview) return;
    const { plan } = preview;
    // shortcut: applies the plan shown, not a fresh one; a sync between preview and click is
    // not re-checked, upgrade when the sync of phase 4 can write in the background.
    applyImportPlan(db, plan).then(
      () => {
        const added = plan.add.items.length;
        const updated = plan.update.items.length;
        setDone(`Importado: ${String(added)} elementos nuevos y ${String(updated)} actualizados.`);
        setPreview(undefined);
      },
      () => {
        setError('No pudimos guardar la importación. No se cambió nada. Intenta de nuevo.');
      },
    );
  };

  const exportNow = () => {
    setExportFailed(false);
    const now = Date.now();
    readDataset(db, { deleted: false })
      .then((data) => {
        const day = formatDate(now).split('-').reverse().join('-');
        download(exportBackup(data, now), `al-dia-respaldo-${day}.json`);
      })
      .catch(() => {
        setExportFailed(true);
      });
  };

  return (
    <section className="backup" aria-labelledby="backup-title">
      <h2 className="field-title" id="backup-title">
        Respaldo
      </h2>

      <div className="card">
        <h3>Importar</h3>
        <p className="muted">
          Elige un respaldo de la app anterior, uno de <span translate="no">Al día</span> o un
          archivo de la carpeta de sincronización. Se lee en este dispositivo; no se sube a ningún
          lado. Antes de guardar nada verás qué cambiaría.
        </p>
        <label>
          Archivo de respaldo (.json)
          <input
            className="input"
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(e) => void pick(e)}
          />
        </label>
        {busy && (
          <p className="muted" role="status">
            Leyendo el archivo…
          </p>
        )}
        {error && (
          <p className="backup-error" role="alert">
            {error}
          </p>
        )}
        {done && <p role="status">{done}</p>}

        {preview && (
          <div className="backup-preview">
            <h4>Esto pasaría al importar {preview.kind}</h4>
            <table>
              <thead>
                <tr>
                  <th scope="col">Qué</th>
                  <th scope="col">Se añade</th>
                  <th scope="col">Se actualiza</th>
                  <th scope="col">Se omite</th>
                </tr>
              </thead>
              <tbody>
                {COUNTED.map(([key, label]) => (
                  <tr key={key}>
                    <th scope="row">{label}</th>
                    <td>{preview.plan.add[key].length}</td>
                    <td>{preview.plan.update[key].length}</td>
                    <td>{preview.plan.skip[key].length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {changes(preview.plan) === 0 && (
              <p className="muted">No hay nada nuevo para importar: ya lo tienes todo.</p>
            )}

            {preview.duplicates.length > 0 && (
              <div>
                <h4>Posibles duplicados ({preview.duplicates.length})</h4>
                <p className="muted">
                  Se importan igual. Puedes revisarlos después en la Biblioteca.
                </p>
                <ul>
                  {preview.duplicates.slice(0, SHOWN_DUPLICATES).map((d, i) => (
                    <li key={i}>
                      «{d.incoming}» se parece a «{d.existing}» ({MATCH_LABELS[d.level]})
                    </li>
                  ))}
                </ul>
                {preview.duplicates.length > SHOWN_DUPLICATES && (
                  <p className="muted">Y {preview.duplicates.length - SHOWN_DUPLICATES} más.</p>
                )}
              </div>
            )}

            {preview.issues.length > 0 && (
              <div>
                <h4>Filas que se dejan fuera ({preview.issues.length})</h4>
                <ul>
                  {preview.issues.slice(0, SHOWN_ISSUES).map((issue, i) => (
                    <li key={i}>
                      {TABLE_LABELS[issue.table]}, fila {issue.index + 1}: {issue.message}
                    </li>
                  ))}
                </ul>
                {preview.issues.length > SHOWN_ISSUES && (
                  <p className="muted">Y {preview.issues.length - SHOWN_ISSUES} más.</p>
                )}
              </div>
            )}

            <div className="actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={changes(preview.plan) === 0}
                onClick={apply}
              >
                Importar
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPreview(undefined);
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Exportar</h3>
        <p className="muted">
          Descarga un archivo con toda tu biblioteca, incluidas tus notas. Guárdalo en un lugar
          privado: quien lo abra puede leer todo.
        </p>
        {exportFailed && <p role="alert">No pudimos preparar el archivo. Intenta de nuevo.</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={exportNow}>
            Exportar respaldo
          </button>
        </div>
      </div>
    </section>
  );
}
