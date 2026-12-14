import { Link } from 'react-router';

// The gym's home. Phase 3 fills it task by task: starting and continuing a session
// (task 5), body measurements (task 6) and progress (task 7).
export function GymScreen() {
  return (
    <>
      <h1 className="page-title">Gimnasio</h1>
      <nav aria-label="Gimnasio">
        <ul className="rows">
          <li className="row">
            <Link to="/gimnasio/ejercicios" className="row-title row-link">
              Ejercicios
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
