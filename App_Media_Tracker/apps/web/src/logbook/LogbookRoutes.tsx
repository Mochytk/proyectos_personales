import { Route, Routes } from 'react-router';
import { FinishedList, LogbookLayout } from './Logbook';
import { StatsScreen, YearScreen } from './Stats';

// Everything under /bitacora: finished items, Estadísticas and Tu año.
export function LogbookRoutes() {
  return (
    <Routes>
      <Route element={<LogbookLayout />}>
        <Route index element={<FinishedList />} />
        <Route path="estadisticas" element={<StatsScreen />} />
      </Route>
      <Route path="anio/:year" element={<YearScreen />} />
    </Routes>
  );
}
