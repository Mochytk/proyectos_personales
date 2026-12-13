import { resolveStyle } from '@media-tracker/shared';
import { useEffect } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router';
import type { MediaDb } from '../db/db';
import { AddItemScreen } from '../add/AddItemScreen';
import { AddMenu } from '../add/AddMenu';
import { DatabaseProvider } from '../db/DatabaseProvider';
import { ItemPlaceholder } from '../screens/ItemPlaceholder';
import { NotFoundScreen } from '../screens/NotFoundScreen';
import { Placeholder } from '../screens/Placeholder';
import { SettingsScreen } from '../settings/SettingsScreen';
import { useSettings } from '../settings/useSettings';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { useToday } from './useToday';

const ICONS = {
  enjoying: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM10 8.5l5 3.5-5 3.5z',
  library: 'M3 20h18M6 20V6M10 20V4M14 20V8l4-1 2 13',
  planner: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  logbook: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
};

function Tab(props: { to: string; label: string; icon: string; className?: string }) {
  const { to, label, icon, className = 'tab' } = props;
  return (
    <NavLink to={to} end className={className}>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icon} />
      </svg>
      <span>{label}</span>
    </NavLink>
  );
}

// Puts the style to draw on <html data-style>, which selects its CSS tokens (ADR 0010).
export function SavedStyle() {
  const style = resolveStyle(useSettings().style, useToday());
  useEffect(() => {
    document.documentElement.dataset.style = style;
  }, [style]);
  return null;
}

// Hiding a section in Ajustes only removes its tab (the screens stay reachable by address),
// except that the home goes to the library when Disfrutando is hidden.
export function AppRoutes() {
  const { showEnjoying } = useSettings();
  return (
    <Routes>
      <Route
        index
        element={
          showEnjoying ? (
            <Placeholder title="Disfrutando" text="Aquí verás lo que tienes en curso." />
          ) : (
            <Navigate to="/biblioteca" replace />
          )
        }
      />
      <Route
        path="biblioteca"
        element={
          <Placeholder
            title="Biblioteca"
            text="Aquí vivirán tus películas, series, libros y juegos."
          />
        }
      />
      <Route path="biblioteca/:id" element={<ItemPlaceholder />} />
      <Route path="anadir/:type" element={<AddItemScreen />} />
      <Route
        path="planificador"
        element={
          <Placeholder
            title="Planificador"
            text="Aquí verás lo que tienes para hoy y los próximos días."
          />
        }
      />
      <Route
        path="bitacora"
        element={
          <Placeholder title="Bitácora" text="Aquí quedará el registro de lo que has terminado." />
        }
      />
      <Route path="ajustes" element={<SettingsScreen />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  );
}

function Shell() {
  const { showEnjoying, showPlanner, showLogbook } = useSettings();
  const { pathname } = useLocation();
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <nav className="nav" aria-label="Secciones">
        <span className="brand" translate="no">
          Al día
        </span>
        {/* On the form itself the button would only cover the fields. */}
        {!pathname.startsWith('/anadir') && <AddMenu />}
        {showEnjoying && <Tab to="/" label="Disfrutando" icon={ICONS.enjoying} />}
        <Tab to="/biblioteca" label="Biblioteca" icon={ICONS.library} />
        {showPlanner && <Tab to="/planificador" label="Planificador" icon={ICONS.planner} />}
        {showLogbook && <Tab to="/bitacora" label="Bitácora" icon={ICONS.logbook} />}
        <Tab to="/ajustes" label="Ajustes" icon={ICONS.settings} className="tab tab-settings" />
      </nav>
      <main className="main" id="contenido" tabIndex={-1}>
        <ErrorBoundary resetKey={pathname}>
          <AppRoutes />
        </ErrorBoundary>
      </main>
    </>
  );
}

export function App({ open }: { open?: () => Promise<MediaDb> }) {
  return (
    <ErrorBoundary>
      <DatabaseProvider {...(open ? { open } : {})}>
        <SavedStyle />
        <Shell />
      </DatabaseProvider>
    </ErrorBoundary>
  );
}
