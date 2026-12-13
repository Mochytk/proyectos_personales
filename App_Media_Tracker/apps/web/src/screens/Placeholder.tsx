// A section whose screen arrives in a later release; it keeps the shell and navigation real.
export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h1 className="page-title">{title}</h1>
      <div className="card">
        <p>{text}</p>
        <p className="muted">Todavía no hay nada que mostrar aquí.</p>
      </div>
    </>
  );
}
