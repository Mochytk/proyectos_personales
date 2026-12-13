import { Link } from 'react-router';

export function NotFoundScreen() {
  return (
    <>
      <h1 className="page-title">No encontramos esta página</h1>
      <div className="problem">
        <p className="detail">La dirección no existe o ya no está disponible.</p>
        <Link to="/" className="btn btn-primary">
          Volver al inicio
        </Link>
      </div>
    </>
  );
}
