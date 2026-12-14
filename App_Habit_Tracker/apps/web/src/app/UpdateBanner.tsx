// Shown when a new version is installed and waiting. Updating reloads the app; "Después"
// keeps the current version until every window of the app is closed (ADR 0002).
export function UpdateBanner({
  onUpdate,
  onDismiss,
}: {
  onUpdate: () => void;
  onDismiss: () => void;
}) {
  return (
    <aside className="update-banner" aria-label="Versión nueva">
      <p role="status">Hay una versión nueva de Constancia.</p>
      <div className="update-banner-actions">
        <button type="button" className="button button-small" onClick={onDismiss}>
          Después
        </button>
        <button type="button" className="button button-primary button-small" onClick={onUpdate}>
          Actualizar
        </button>
      </div>
    </aside>
  );
}
