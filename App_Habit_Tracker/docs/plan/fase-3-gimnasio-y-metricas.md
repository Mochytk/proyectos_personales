# Fase 3 · Gimnasio y métricas corporales: plan de implementación

> **Para agentes:** usar `superpowers:executing-plans` (ejecución nativa, decidida el 23-10-2026) para implementar este plan tarea por tarea. Los pasos usan casillas (`- [ ]`) para marcar el avance.

**Objetivo:** registrar entrenamientos de verdad en el gimnasio, sin conexión:
- rutinas;
- series con peso y repeticiones;
- lo que hiciste la última vez;
- el temporizador de descanso;
- el peso y las medidas corporales;
- los gráficos de progreso.

Todo se sincroniza igual que los hábitos.

**Arquitectura:** el mismo patrón de la fase 1 y la fase 2.
- Los esquemas Zod y los cálculos puros viven en `packages/shared` y se escriben con TDD.
- Las ocho tablas nuevas se sincronizan con el mismo protocolo (ADR 0006).
- En el servidor van en una sola migración; en el cliente, en la versión 2 de la base Dexie.
- Las pantallas usan los repositorios de `apps/web/src/db` y escriben siempre con `writeRows`.

**Stack:** el de las fases 1 y 2. Los gráficos se hacen con SVG propio (decisión pendiente, ver la tarea 7).

**Especificación:**
- [`../catalogo-gym.md`](../catalogo-gym.md): ejercicios, rutinas A y B, medidas, RPE y regla de progresión.
- [`../modelo-de-datos.md`](../modelo-de-datos.md): tablas de gimnasio y cuerpo, y cálculos (1RM de Epley, volumen semanal y récords).
- ADR 0002, 0006, 0007 y 0009.
- La tabla de la fase 3 en [`README.md`](README.md).

**Depende de:** la fase 2 fusionada. **Calendario:** del 15-12 al 21-12-2026.

## Restricciones globales

- Siguen valiendo las de las fases 1 y 2: TypeScript estricto, código en inglés, interfaz en español de Chile, fechas DD-MM-AAAA y un commit por cambio lógico.
- Cada tarea es una rama y una PR hacia `app/habit_tracker`, y se documenta a sí misma (plan, decisiones, ADR).
- **Sin dependencias nuevas.** Los gráficos son SVG propio, salvo que decidas otra cosa en la tarea 7.
- **Pesos en kg**, de 0 a 1000, con hasta 2 decimales.
  - En mancuernas se anota el peso de **una**.
  - En peso corporal se anota el lastre **agregado** (0 si no hay).
- **Las series de calentamiento** (`isWarmup`) no cuentan para el volumen ni para los récords.
- **El 1RM se estima con Epley:** `peso × (1 + reps / 30)`.
  - Con 1 repetición es el peso.
  - Con 0 repeticiones, o con más de 12, no se estima (`null`).
- **El volumen de la semana** va de lunes a domingo y se calcula con la fecha local de la sesión (ADR 0007, con la hora de corte).
- **Los IDs deterministas** se forman con `seedId(kind, slug)`:
  - `exercise:{slug}`, `routine:{slug}` y `metric_type:{key}`;
  - `routine_exercise:{routineSlug}:{position}` (tipo nuevo);
  - las medidas corporales con `body_metric:{metricTypeId}:{localDate}`.
- **El contenido inicial también se crea en producción:**
  - los 30 ejercicios;
  - las rutinas A y B;
  - los 11 tipos de medida.

  Va con `SEED_TIMESTAMP`, así que una edición tuya siempre gana a una copia sin tocar.
- **Entrada de decimales:** se acepta coma o punto (`22,5` y `22.5`). La pantalla muestra coma.

## Foco de revisión

Las cinco situaciones que la especificación no prueba y que más probablemente te afecten:

1. **Escribir `22,5` en el iPhone.** El teclado decimal en español pone coma. Tiene que guardarse 22,5 kg, no `NaN` ni 225 (tarea 1, `parseDecimalInput`).
2. **Una sesión que quedó abierta.** Si cerraste la app o se te olvidó terminarla:
   - al volver, el Gimnasio ofrece "Continuar" o "Terminar";
   - al terminarla, si la última actividad fue hace más de 3 horas, `endedAt` toma la hora de la última serie completada, o la de inicio si no hay ninguna;
   - nunca puede haber dos sesiones en curso desde el mismo dispositivo (tarea 5).
3. **Entrenar pasada la medianoche.** Una sesión que empieza a la 01:00, con la hora de corte en 4, cuenta para el día anterior: su `localDate`, su semana y su volumen (tareas 1 y 5).
4. **Un ejercicio archivado o una rutina borrada con historial.**
   - Las sesiones pasadas siguen mostrando el nombre del ejercicio, y los récords y gráficos lo incluyen.
   - Una sesión cuya rutina ya no existe se muestra como "Sesión libre" (tareas 3, 4 y 7).
5. **Ejercicios de peso corporal sin lastre.** Con peso 0, el 1RM y el volumen dan 0. El récord útil es "más repeticiones en una serie", así que los récords también la registran (tarea 1, `maxReps`).

---

### Tarea 1: `feat/shared-gym-rules`. Esquemas y cálculos (PR #65)

**Archivos:**
- Crear: `packages/shared/src/schemas/gym.ts` y `gym.test.ts`
- Crear: `packages/shared/src/gym/decimal.ts`, `strength.ts`, `records.ts`, `volume.ts`, `progression.ts`, `next-routine.ts` y `body.ts`, cada uno con su `*.test.ts`
- Modificar: `packages/shared/src/ids.ts` (y su test) y `packages/shared/src/index.ts`
- Este plan, que viaja en esta PR

**Interfaces que produce:**
- Esquemas:
  - `exerciseSchema`, `routineSchema`, `routineExerciseSchema`, `workoutSessionSchema`, `sessionExerciseSchema`, `workoutSetSchema`, `metricTypeSchema` y `bodyMetricSchema`, con sus tipos `Exercise`, `Routine`, `RoutineExercise`, `WorkoutSession`, `SessionExercise`, `WorkoutSet`, `MetricType` y `BodyMetric`;
  - `muscleGroupSchema` y `equipmentSchema`.
- IDs:
  - `SeedKind` suma `'routine_exercise'`;
  - `bodyMetricId(metricTypeId: string, date: LocalDate): Promise<string>`.
- Cálculos:
  - `parseDecimalInput(text: string): number | null`
  - `estimateOneRepMax(weightKg: number, reps: number): number | null`
  - `setVolume(set: { reps: number; weightKg: number; isWarmup: boolean }): number`
  - `type LoggedSet = { sessionId: string; localDate: LocalDate; exerciseId: string; reps: number; weightKg: number; isWarmup: boolean; completedAt: string | null }`
  - `personalRecords(sets: LoggedSet[]): Map<string, ExerciseRecords>`, con `ExerciseRecords = { maxWeightKg: number; maxOneRepMax: number | null; maxSessionVolume: number; maxReps: number }`
  - `volumeByWeek(sets: LoggedSet[]): { weekStart: LocalDate; volume: number }[]`, ordenado por semana
  - `lastPerformance(sets: LoggedSet[], exerciseId: string, excludeSessionId: string | null): { localDate: LocalDate; sets: { reps: number; weightKg: number }[] } | null`
  - `shouldIncreaseWeight(sets: { reps: number; isWarmup: boolean; completedAt: string | null }[], target: { targetSets: number; targetRepsMax: number }): boolean`
  - `suggestNextRoutine(routines: Pick<Routine, 'id' | 'sortOrder' | 'archivedAt' | 'deletedAt'>[], sessions: Pick<WorkoutSession, 'routineId' | 'endedAt'>[]): string | null`
  - `latestByType(metrics: Pick<BodyMetric, 'metricTypeId' | 'localDate' | 'value' | 'deletedAt'>[]): Map<string, { localDate: LocalDate; value: number }>`

- [x] **Paso 1: pruebas de los esquemas** (`gym.test.ts`):
  - `muscleGroupSchema` acepta los 10 grupos de `modelo-de-datos.md` y rechaza `piernas`;
  - `workoutSetSchema` acepta `weightKg: 22.5` y rechaza `22.555`, `-1` y `1000.01`;
  - acepta `rpe: 7.5` y `null`, y rechaza `7.3` y `10.5`;
  - acepta `reps` de 0 a 100 y rechaza `101`;
  - `routineExerciseSchema` rechaza `targetRepsMin: 10, targetRepsMax: 8`, con el mensaje "El mínimo no puede ser mayor que el máximo.";
  - rechaza `targetSets: 0` y `targetSets: 11`, y `restSeconds` sobre 600;
  - `workoutSessionSchema` rechaza un `endedAt` anterior a `startedAt`;
  - `metricTypeSchema` acepta `unit` `kg` o `cm` y `key` con el formato `^[a-z0-9_]{1,40}$`;
  - `bodyMetricSchema` rechaza `value: 0`.
- [x] **Paso 2: correr y ver que fallan:** `pnpm --filter @habit-tracker/shared test`.
- [x] **Paso 3: implementar `schemas/gym.ts`** con `syncColumns`. Largos:
  - nombres de ejercicio: 1 a 60;
  - nombres de rutina y de tipo de medida: 1 a 40;
  - notas: hasta 280, nullable;
  - `position` y `sortOrder`: `z.int32()`.

  Para "como mucho 2 decimales", compara `Math.round(v * 100)` con `v * 100`, con una tolerancia de 1e-9. Para el RPE, usa `v * 2` entero.
- [x] **Paso 4: pruebas de los cálculos:**
  - `estimateOneRepMax(100, 5)` ≈ 116,67, `(100, 1)` = 100, `(100, 0)` = `null` y `(60, 13)` = `null`;
  - `parseDecimalInput`:
    - `'22,5'` → 22.5, `' 22.5 '` → 22.5 y `'40'` → 40;
    - `''`, `'abc'`, `'1.234,5'` y `'2,5,1'` → `null`;
  - `setVolume` de un calentamiento es 0;
  - `personalRecords`:
    - ignora los calentamientos y las series sin `completedAt`;
    - con dos sesiones del mismo ejercicio, `maxSessionVolume` es la suma de la mayor;
    - con `weightKg: 0` en todas, `maxReps` es la mayor repetición;
  - `volumeByWeek` agrupa un domingo y el lunes siguiente en semanas distintas;
  - `lastPerformance`:
    - devuelve las series completadas, sin calentamiento, de la sesión más reciente con ese ejercicio;
    - excluye la sesión indicada;
    - devuelve `null` si no hay ninguna;
  - `shouldIncreaseWeight`:
    - es `true` con 3 series de 8 y objetivo `{3, 8}`;
    - es `false` si una serie quedó en 7, o si solo hay 2 series;
  - `suggestNextRoutine`:
    - sin sesiones, devuelve la primera por `sortOrder`;
    - después de A, devuelve B; después de B, devuelve A;
    - ignora las rutinas archivadas o borradas, y las sesiones sin `endedAt`;
  - `latestByType` se queda con la fecha más reciente e ignora las borradas;
  - `bodyMetricId(a, '2026-12-15')` es estable y distinto para otra fecha.
- [x] **Paso 5: correr, implementar cada archivo y volver a correr** hasta que todo pase, también con `pnpm test:tz`.
- [x] **Paso 6: commits.**
  - Uno por archivo de lógica.
  - Otro con el plan: este archivo, la fila en `README.md` y una línea en `docs/decisiones.md` sobre `maxReps` y sobre aceptar coma o punto.

**Al implementarla (PR #65):**
- `LoggedSet` vive en `gym/strength.ts`, no en `records.ts`, porque también la usa `volume.ts`.
- Se agregaron dos funciones de apoyo: `isWorkingSet` (una serie completada que no es de calentamiento) y `roundTo2`.
- `estimateOneRepMax` devuelve el valor sin redondear. La pantalla lo redondea al mostrarlo.

### Tarea 2: `feat/gym-sync-tables`. Las tablas nuevas en el protocolo (PR #66)

**Archivos:**
- Modificar:
  - `packages/shared/src/sync/contract.ts`: `SYNC_TABLES`, `SYNC_ROW_SCHEMAS` y la unión;
  - `apps/api/src/db/schema/sync.ts` y `apps/api/src/sync/tables.ts`;
  - `apps/web/src/db/db.ts` (`SyncedRows` y `this.version(2)`).
- Crear: `apps/api/drizzle/0002_gym_tables.sql`, generado con `pnpm --filter @habit-tracker/api db:generate`, en su propio commit.
- Pruebas: `apps/api/src/sync/sync.test.ts` y `isolation.test.ts`, y `apps/web/src/db/db.test.ts`.

**Interfaces:**
- **Orden de `SYNC_TABLES` (padres primero):** las 6 actuales, después `exercises`, `routines`, `routineExercises`, `workoutSessions`, `sessionExercises`, `workoutSets`, `metricTypes` y `bodyMetrics`.
- **Tablas Drizzle** (`snake_case` en SQL), con `synced()` y `keys()`:
  - `weightKg`, `rpe` y `value` son `doublePrecision`;
  - `isWarmup` es `boolean`;
  - las fechas locales son `date` con `mode: 'string'`, como en `checkIns`.
- **Índices Dexie, versión 2:**
  - `exercises: 'id, muscleGroup'`
  - `routines: 'id, sortOrder'`
  - `routineExercises: 'id, routineId'`
  - `workoutSessions: 'id, localDate, endedAt'`
  - `sessionExercises: 'id, sessionId, exerciseId'`
  - `workoutSets: 'id, sessionExerciseId'`
  - `metricTypes: 'id, sortOrder'`
  - `bodyMetrics: 'id, metricTypeId, localDate'`

- [x] **Paso 1: pruebas que fallan.**
  - Un *push* con un `workoutSets` válido devuelve `accepted`, y un *pull* lo trae.
  - Con `weightKg: 22.555` responde 400 y no guarda nada.
  - Aislamiento: el usuario B no ve en el *pull* las series ni las medidas del usuario A.
  - Si B sube una fila con el mismo `id` que una de A, no pisa la de A.
  - Dexie: una base creada en la versión 1 con un hábito abre en la versión 2 sin perderlo.
- [x] **Paso 2: implementar el contrato, las tablas y la versión 2.** Generar la migración y revisar el SQL: solo `CREATE TABLE` y `CREATE INDEX`.
- [x] **Paso 3: correr todas las pruebas** de la API, de la web y del monorepo.
- [x] **Paso 4: commits.**
  - Uno para el contrato y Dexie.
  - Otro para el esquema Drizzle.
  - La migración en su propio commit, con la reversa en el mensaje: `DROP TABLE` de las 8 tablas.
  - Otro para la documentación:
    - `modelo-de-datos.md`, con los tipos exactos;
    - `cuentas.md`, recordando que la migración se corre antes de la *release*.

> **Al implementarla (PR #66):**
> - Las pruebas de aislamiento quedaron en `apps/api/src/sync/sync.test.ts` (no hay un `isolation.test.ts` aparte) y usan cuentas nuevas, para no mover las cuentas de las pruebas de *pull*.
> - `apps/api/src/db/schema.test.ts` también revisa que las 8 tablas tengan su llave `(user_id, id)` y su índice `(user_id, server_seq)`, y los tipos de `weight_kg`, `rpe` e `is_warmup`.
> - Tipos en Postgres: `target_sets`, `target_reps_min`, `target_reps_max`, `rest_seconds` y `reps` son `smallint`. `position` y `sort_order` son `integer`, como en los hábitos.
> - La versión 2 de Dexie no tiene función de migración: solo agrega tablas.
> - La PR va apilada sobre la #65 (tarea 1), porque usa sus esquemas.

### Tarea 3: `feat/exercise-catalog`. Catálogo de ejercicios (PR #72)

**Archivos:**
- Crear:
  - `apps/web/src/db/exercises-repo.ts` (y su test);
  - `apps/web/src/gym/exercise-catalog.ts`, con los 30 ejercicios de `catalogo-gym.md`: slug en inglés, nombre en español, grupo y equipo;
  - `apps/web/src/gym/ExercisesScreen.tsx` y `ExerciseForm.tsx`.
- Modificar:
  - `apps/web/src/db/defaults.ts` (`ensureDefaults` crea los ejercicios que falten);
  - `apps/web/src/app/App.tsx` (rutas `gimnasio/ejercicios`, `gimnasio/ejercicios/nuevo` y `gimnasio/ejercicios/:id/editar`).

**Interfaces:** `exercisesRepo(db)` con:
- `list(): Promise<Exercise[]>`, con los archivados al final;
- `save(input: NewExercise | Exercise): Promise<Exercise>`;
- `archive(id: string): Promise<void>`;
- `NewExercise = Pick<Exercise, 'name' | 'muscleGroup' | 'equipment' | 'notes'>`.

- [x] **Paso 1: pruebas.**
  - `ensureDefaults` crea 30 ejercicios con id `seedId('exercise', slug)`.
  - Si se corre dos veces, no duplica.
  - No resucita un ejercicio que borraste.
  - `archive` conserva la fila con `archivedAt`.
  - La pantalla agrupa por músculo, con los títulos "Pecho", "Espalda"… "Core".
  - El formulario muestra "Escribe un nombre." si el nombre queda vacío.
- [x] **Paso 2: implementar y verificar** con `pnpm test`, `pnpm lint` y `pnpm typecheck`.
- [x] **Paso 3: commits** (repo y contenido inicial; pantallas) y documentación (plan y decisiones).

**Al implementarla (PR #72):**
- La pestaña **Gimnasio** llegó en esta tarea y no en la 5. Sin ella, a los ejercicios no se podía llegar. Por ahora la pantalla de Gimnasio solo enlaza a Ejercicios; la tarea 5 la completa.
- `exercisesRepo` también tiene `unarchive`, para el botón Reactivar, igual que en los hábitos.
- El E2E de estilos pasa axe también por `/gimnasio` y `/gimnasio/ejercicios`, en los 3 estilos × 2 modos.

### Tarea 4: `feat/routines`. Rutinas y las plantillas A y B

**Archivos:**
- Crear:
  - `apps/web/src/db/routines-repo.ts` (y su test);
  - `apps/web/src/gym/routine-templates.ts`, con A y B exactas de `catalogo-gym.md`;
  - `apps/web/src/gym/RoutinesScreen.tsx` y `RoutineEditScreen.tsx`.
- Modificar: `defaults.ts` y `App.tsx` (rutas `gimnasio/rutinas`, `gimnasio/rutinas/nueva` y `gimnasio/rutinas/:id/editar`).

**Interfaces:** `routinesRepo(db)` con:
- `list(): Promise<Routine[]>`;
- `withExercises(id: string): Promise<{ routine: Routine; items: RoutineExercise[] } | undefined>`, con los ítems ordenados por `position`;
- `save(routine: NewRoutine | Routine, items: RoutineItemInput[]): Promise<Routine>`. Reemplaza los ítems: borra con borrado lógico los que ya no están y renumera `position` desde 0;
- `remove(id: string): Promise<void>`, con borrado lógico de la rutina y sus ítems.

Usa `suggestNextRoutine` de la tarea 1.

- [ ] **Paso 1: pruebas.**
  - La rutina A trae 6 ítems y la B trae 7. Sentadilla es `3 × 6–8` con `150 s`.
  - Los ids de los ítems son `seedId('routine_exercise', 'full-body-a:0')`…
  - Reordenar dos ítems y guardar deja `position` en 0, 1, 2…
  - Quitar un ítem lo marca con `deletedAt`.
  - La pantalla de rutinas marca "Siguiente" en la rutina que sugiere `suggestNextRoutine`.
- [ ] **Paso 2: implementar y verificar.**
- [ ] **Paso 3: commits y documentación.**

### Tarea 5: `feat/workout-session`. Sesión en curso

**Archivos:**
- Crear:
  - `apps/web/src/db/sessions-repo.ts` (y su test);
  - `apps/web/src/gym/GymScreen.tsx` (pestaña **Gimnasio**, ruta `gimnasio`);
  - `apps/web/src/gym/SessionScreen.tsx` (ruta `gimnasio/sesion/:id`);
  - `apps/web/src/gym/SetRow.tsx` y `RestTimer.tsx`.
- Modificar: `App.tsx` (pestaña y rutas) y `today.css` o una hoja `gym.css` con variables de los tres estilos.

**Interfaces:** `sessionsRepo(db)` con:
- `current(): Promise<WorkoutSession | undefined>`: la sesión sin `endedAt` más reciente;
- `start(routineId: string | null, now: Date, settings: UserSettings): Promise<string>`.
  - Si ya hay una en curso, la devuelve.
  - Si no, crea la sesión con `localDate = toLocalDate(now, …)` y copia los ítems de la rutina como `sessionExercises`, con las series objetivo vacías;
- `addExercise(sessionId: string, exerciseId: string): Promise<void>`;
- `saveSet(set: WorkoutSet): Promise<void>`: guardado continuo, una escritura por cambio confirmado;
- `addSet(sessionExerciseId: string): Promise<void>`: copia el peso de la serie anterior;
- `finish(id: string, now: Date): Promise<void>`:
  - `endedAt` es `now`;
  - si la última actividad (la última serie completada, o el inicio si no hay ninguna) fue hace más de 3 horas, `endedAt` toma esa hora, para que una sesión olvidada no dure un día entero;
- `loggedSets(): Promise<LoggedSet[]>`, para la tarea 7.

**Comportamiento:**
- **"La última vez":** bajo cada ejercicio, por ejemplo "La última vez (12-12-2026): 60 × 8, 60 × 8, 60 × 7", con `lastPerformance`.
- **Subir el peso:** si `shouldIncreaseWeight` da `true` para la sesión anterior, aparece "Sube el peso hoy".
- **Temporizador:** al marcar una serie como hecha (se guarda su `completedAt`), cuenta hacia atrás el `restSeconds` del ítem, o 90 s en una sesión libre.
  - El tiempo restante se calcula con `completedAt + restSeconds − ahora`, así que sobrevive a una recarga.
  - Al llegar a 0 avisa en pantalla con `aria-live="assertive"`.
- **Las entradas** usan `inputMode="decimal"` y `parseDecimalInput`.

- [ ] **Paso 1: pruebas del repo.**
  - `start` dos veces devuelve el mismo id.
  - `start(null)` crea una sesión libre.
  - A las 01:00 (America/Santiago, corte 4) la `localDate` es la del día anterior.
  - `finish` de una sesión cuya última serie se completó hace 10 horas deja `endedAt` en ese `completedAt`. Con la última serie hace 5 minutos, deja `endedAt` en `now`.
- [ ] **Paso 2: pruebas de componentes.**
  - Escribir "22,5" en el peso y salir del campo guarda 22.5.
  - Marcar una serie muestra el temporizador con "2:30" para sentadilla.
  - Recargar a mitad de la sesión conserva las series.
  - "La última vez" muestra las series de la sesión anterior.
- [ ] **Paso 3: implementar y verificar** con unitarias y el E2E existente, incluidos los estilos y axe.
- [ ] **Paso 4: commits** (repo; pantalla de Gimnasio; sesión; temporizador) y documentación.

### Tarea 6: `feat/body-metrics`. Peso y medidas

**Archivos:**
- Crear:
  - `apps/web/src/db/body-repo.ts` (y su test);
  - `apps/web/src/gym/BodyScreen.tsx` (ruta `gimnasio/cuerpo`, enlazada desde Gimnasio).
- Modificar: `defaults.ts`, con los 11 tipos de medida en el orden de `catalogo-gym.md`.

**Interfaces:** `bodyRepo(db)` con:
- `types(): Promise<MetricType[]>`;
- `record(metricTypeId: string, date: LocalDate, value: number): Promise<void>`. Hace un *upsert* con `bodyMetricId`: una medida por tipo y día;
- `history(metricTypeId: string): Promise<BodyMetric[]>`;
- `saveType(input): Promise<MetricType>`.

- [ ] **Paso 1: pruebas.**
  - Registrar dos veces el peso el mismo día deja una sola fila, con el último valor.
  - Cada medida muestra "Último: 12-12-2026 (hace 3 días)" o "Sin registros".
  - Las izquierdas y derechas aparecen de a pares.
  - Un valor 0 muestra "Ingresa un número mayor que 0.".
- [ ] **Paso 2: implementar y verificar.**
- [ ] **Paso 3: commits y documentación.**

### Tarea 7: `feat/progress-charts`. Récords y gráficos

**Decisión previa (pídela con la tarea 5):** gráficos en SVG propio (recomendado: 0 KB de dependencias y control total de la accesibilidad y los tres estilos) o Recharts 3 (se mide su peso en el *bundle* antes de proponerlo).

**Archivos:**
- Crear:
  - `apps/web/src/gym/ProgressScreen.tsx` (ruta `gimnasio/progreso`);
  - `apps/web/src/ui/LineChart.tsx` y `BarChart.tsx`, cada uno con su test.

**Interfaces:**
- `LineChart({ points: { date: LocalDate; value: number }[]; label: string; unit: string })`
- `BarChart({ bars: { label: string; value: number }[]; label: string; unit: string })`

Los dos renderizan un `<svg role="img" aria-label>` más una `<table>` visible para lectores de pantalla, con los mismos datos.

**Contenido de la pantalla:**
- por ejercicio, el mejor 1RM estimado de cada sesión (línea) y los récords: peso, 1RM, volumen de una sesión y repeticiones;
- el volumen semanal de las últimas 12 semanas (barras);
- el peso corporal (línea).

Los ejercicios archivados se pueden elegir, marcados "(archivado)".

- [ ] **Paso 1: pruebas.**
  - `LineChart` con 3 puntos dibuja un `path` y una tabla de 3 filas con las fechas en DD-MM-AAAA.
  - Con 0 puntos muestra "Todavía no hay datos.".
  - Los récords de un ejercicio de peso corporal muestran "Más repeticiones: 12".
- [ ] **Paso 2: implementar y verificar.** Medir el *bundle* antes y después con `pnpm --filter @habit-tracker/web build`.
- [ ] **Paso 3: commits y documentación.** Actualizar el ADR 0002: la sección "Gráficos" queda decidida.

### Tarea 8: `test/gym-e2e`. Sesión completa sin conexión

**Archivos:**
- Crear: `apps/web/e2e/gym.spec.ts` (sin servidor) y un caso nuevo en `apps/web/e2e/sync.spec.ts`.

- [ ] **Paso 1: `gym.spec.ts`.** Sin red, en móvil y escritorio:
  - empezar la rutina sugerida;
  - anotar 3 series con "22,5";
  - ver el temporizador;
  - terminar;
  - ver la sesión en el historial y el récord en Progreso.

  axe sin violaciones en Gimnasio, Sesión, Cuerpo y Progreso, en los 3 estilos y los 2 modos.
- [ ] **Paso 2: `sync.spec.ts`.**
  - El dispositivo A, sin conexión, hace una sesión completa y registra el peso. Al volver la red, el dispositivo B ve la sesión y el peso en menos de 30 s.
  - Otra cuenta no ve nada.
- [ ] **Paso 3: correr** `pnpm --filter @habit-tracker/web e2e` y `e2e:sync`, y después el CI.
- [ ] **Paso 4: commits y documentación.** Marcar la fase en `README.md`.

**Cierre de la fase:**
- revisión de seguridad independiente (un subagente que no vio el código), sobre todo el aislamiento de las 8 tablas nuevas y la validación de los números;
- después, la etiqueta `phase-3-ok`.

## Decisiones tomadas (13-12-2026)

1. **Terminar una sesión marca un hábito: sí.**
   - En Ajustes eliges el hábito, por ejemplo "Entrenar". Al terminar una sesión queda hecho ese día.
   - Va en la tarea 5 y necesita la columna `training_habit_id` en `user_settings`.
2. **Gráficos en SVG propio, sin librerías**, con dos condiciones:
   - mantener la dirección visual de los tres estilos;
   - que las pruebas lo cubran (tarea 7).
