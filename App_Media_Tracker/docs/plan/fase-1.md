# Fase 1 · Núcleo local: plan de implementación

> **Para agentes:** usar `superpowers:subagent-driven-development` para implementar este plan tarea por tarea, con TDD en `packages/shared`. Las casillas (`- [ ]`) marcan el avance.

**Objetivo:** al cerrar la fase, «Al día» funciona en el navegador sin servidor:
- importas tus respaldos de la app actual;
- añades por tipo;
- te avisa de duplicados;
- ves Disfrutando con las sagas libro por libro;
- usas Biblioteca, Listas y el detalle con progreso y temporadas;
- usas el Planificador, la Bitácora y las Estadísticas;
- exportas un respaldo v6.

**Arquitectura:**
- La lógica pura vive en `@media-tracker/shared`: esquemas Zod, IDs, migraciones, importador, duplicados, orden de sagas y estilo.
- `apps/web` (`@media-tracker/web`) lee y escribe solo en Dexie, y las pantallas leen con `useLiveQuery`.
- Cada escritura deja la fila marcada para la *outbox* que sincroniza la fase 4.

**Stack:** el de Constancia (ver «Dependencias»). La búsqueda en TMDB, RAWG y Open Library llega en la fase 2, y las sugerencias de saga en la fase 3. En esta fase, «Añadir» abre directo el formulario a mano.

**Especificación:**
- Documento maestro: HU-1 a HU-9 y HU-14 a HU-17.
- [`../modelo-de-datos.md`](../modelo-de-datos.md).
- ADR [0002](../decisions/0002-cliente-y-estado-local.md), [0006](../decisions/0006-modelo-de-datos-y-migracion.md), [0007](../decisions/0007-sagas-jerarquicas.md), [0008](../decisions/0008-duplicados.md) y [0010](../decisions/0010-identidad-visual.md).
- La página de estilos [`../diseno/direcciones.html`](../diseno/direcciones.html).

**Depende de:** la fase 0 fusionada (#51, #52 y #53) y la aprobación de las dependencias nuevas.

## Restricciones globales

- TypeScript estricto con `noUncheckedIndexedAccess`. Código y comentarios en inglés; textos de interfaz en español de Chile, cortos.
- Fechas en pantalla en `DD-MM-AAAA`. Las fechas internas son milisegundos UTC, salvo `releaseDate`.
- Toda pantalla funciona igual en los tres estilos (`estante`, `fotograma`, `portada`) y en claro y oscuro. Las pruebas que dependen del estilo usan `describe.each`.
- Áreas táctiles de 44 px o más, foco visible, `prefers-reduced-motion` y `prefers-color-scheme`.
- Datos de prueba siempre sintéticos. Ningún respaldo real entra al repo.
- `dangerouslySetInnerHTML` está prohibido por una regla de ESLint. Todo texto importado se trata como texto.
- Un commit por cambio lógico, con `git push` después de cada uno, y una PR por rama hacia `app/Media_Tracker`.
- Lógica trasladada de `MediaTracker/store/*.ts`: se copia con sus pruebas de `MediaTracker/tests/*.test.ts` y se adapta al modelo nuevo. La app actual no se modifica.

## Foco de revisión

Las cinco situaciones que más probablemente te afecten y que las historias no cubren:

1. **Importar el mismo respaldo dos veces, o en dos navegadores.** No debe duplicar elementos, listas ni sagas (tarea 2.3).
2. **Un respaldo enorme o malicioso.** Archivos de más de 20 MB, `__proto__`, HTML en los títulos: se rechaza con un mensaje claro, sin pantalla en blanco (tarea 2.5).
3. **IndexedDB no disponible o borrada** (navegación privada, o iOS que borró los datos). Debe verse un mensaje claro, no un spinner infinito (tarea 4.4).
4. **Doble toque en «+1 episodio».** Debe sumar una vez por toque, sin saltarse ni repetir (tarea 7.3).
5. **Un libro en dos sagas** (*Iron Gold*). Se cuenta una sola vez y Disfrutando dice «libro 5 de 7» (tarea 1.5).

---

## PR 1.1 · `feat/media-shared-core`

### Tarea 1.1: IDs

- **Archivos:** `packages/shared/src/ids.ts` y su prueba.
- **Interfaces:**
  - `uuidV5(name, namespace): Promise<string>`, con `crypto.subtle` y sin dependencias; la misma implementación que Constancia (`ids.ts`);
  - `MEDIA_TRACKER_NAMESPACE`;
  - `legacyItemId(oldId)`, `legacyListId(oldId)`, `legacySagaId(name)`, `listEntryId(listId, itemId)`, `collectionEntryId(collectionId, childId)`, `dismissalId(a, b)` y `SETTINGS_ID`.
- **Pruebas:**
  - el vector conocido de RFC 4122 (`python.org` con el espacio DNS);
  - un id que ya es UUID se conserva;
  - `legacySagaId('Mistborn')` es igual a `legacySagaId(' mistborn ')`.
- [ ] Pruebas que fallan → implementación → commit `feat(shared): deterministic ids`.

### Tarea 1.2: esquemas Zod

- **Archivos:** `packages/shared/src/schema/{item,list,collection,settings,common}.ts`.
- **Contenido:**
  - las tablas de `modelo-de-datos.md` con sus límites: título de 300 caracteres, notas de 10.000, `progress` entre 0 y 1, y `rating` de 1 a 5;
  - columnas comunes: `id`, `createdAt`, `updatedAt` y `deletedAt`;
  - `MEDIA_TYPES`, con los 12 tipos reales, reemplaza al `MEDIA_KINDS` provisional.
- **Pruebas:** los campos desconocidos se descartan, los límites se respetan y `__proto__` no contamina el objeto.
- [ ] Commit `feat(shared): zod schemas for the data model`.

### Tarea 1.3: título normalizado y año

- **Archivos:** `packages/shared/src/text.ts`.
- **Interfaces:**
  - `normalizeTitle(s)`: minúsculas, sin tildes, sin artículos iniciales (`el`, `la`, `the`), sin puntuación y con espacios colapsados;
  - `yearFrom({ releaseDate, subtitle, type })`.
- **Pruebas:** «El Señor de los Anillos» y «señor de los anillos» dan lo mismo, y «Dune» no es igual a «Dune: Parte dos».
- [ ] Commit `feat(shared): title normalization and year`.

### Tarea 1.4: lógica trasladada

- **Qué se traslada:** `progress.ts`, `seasons.ts`, `completion.ts`, `smartLists.ts` y `dates.ts` (la parte de recordatorios y `bucketFor`), con sus pruebas.
- **Qué se adapta:**
  - `listId` pasa a `list_entries`;
  - `saga` pasa a `collections`.
- [ ] Commit `feat(shared): port progress, seasons, completion and smart lists`.

### Tarea 1.5: orden de sagas

- **Archivos:** `packages/shared/src/collections.ts`.
- **Interfaces:**
  - `flattenCollection(rootId, collections, entries)`: devuelve el orden completo según el ADR 0007, con los hijos por `position`, las subsagas desplegadas en su lugar y cada elemento contado una vez;
  - `positionOf(itemId, flat)`;
  - `sagaTotal(root, flat)`: `plannedCount`, o los elementos que tienes;
  - `validateTree()`: impide ciclos, una profundidad mayor que 4 y que un hijo se repita en la misma saga.
- **Pruebas:**
  - *Red Rising* con trilogía, tetralogía e *Iron Gold* también en la raíz da «5 de 7»;
  - *Mort* en dos sagas aparece en ambas;
  - un ciclo se rechaza.
- [ ] Commit `feat(shared): hierarchical saga order`.

### Tarea 1.6: estilo y rotación

- **Archivos:** `packages/shared/src/style.ts`.
- **Interfaz:** `resolveStyle(setting, today)`. La semana del 23-11-2026 es `estante` y el orden es estante → fotograma → portada.
- **Pruebas:** fechas fijas, que también pasan con `TZ=Asia/Tokyo`.
- [ ] Commit `feat(shared): resolve the visual style with weekly rotation`.

## PR 1.2 · `feat/media-legacy-import`

### Tarea 2.1: respaldos v1 a v5

- Copiar `MediaTracker/tests/fixtures/backups/v1.json` a `v5.json` a `packages/shared/test/fixtures/backups/`.
- Trasladar `parseBackup` y `BACKUP_MIGRATIONS` desde `store/backup.ts` sin cambiar su comportamiento. Las pruebas de `backup-compat.test.ts` vienen con ellos.
- [ ] Commit `feat(shared): read legacy backups v1 to v5`.

### Tarea 2.2: archivos de sincronización

- Crear un analizador de `media-tracker-sync` v1 (`data: { items, lists, deleted }`).
- Crear un archivo sintético congelado: `fixtures/sync/v1.json`.
- [ ] Commit `feat(shared): read legacy sync files`.

### Tarea 2.3: conversión al modelo nuevo

- **Archivos:** `packages/shared/src/import/legacy.ts`.
- **Reglas (ADR 0006):**
  - IDs deterministas;
  - `listId` pasa a `list_entries`;
  - `saga` pasa a `collection` y `collection_entry`;
  - `externalId` pasa a `externalKeys`;
  - `year` se deriva al importar;
  - `progress` se mantiene igual;
  - las listas sin `createdAt` reciben uno;
  - las papeleras de los archivos de sincronización se aplican con la regla de `store/sync.ts`.
- **Prueba:** convertir dos veces el mismo archivo da exactamente las mismas filas.
- [ ] Commit `feat(shared): convert legacy data to the new model`.

### Tarea 2.4: plan de importación

- **Interfaz:** `buildImportPlan(current, incoming)`: `{ add, update, skip, possibleDuplicates }`. Gana el `updatedAt` más nuevo.
- **Prueba:** al importar un respaldo, lo que estaba borrado revive (paridad con `importData`).
- [ ] Commit `feat(shared): import plan`.

### Tarea 2.5: límites y respaldos hostiles

- **Límites:** archivo de 20 MB, 50.000 elementos y texto de 10.000 caracteres. Se descartan `__proto__` y los campos desconocidos.
- **Fixtures sintéticos:** `hostile-proto.json`, `hostile-html.json` y `oversized.json` (este se genera en la prueba).
- [ ] Commit `feat(shared): reject hostile backups`.

### Tarea 2.6: exportar v6

- `exportBackup(data)` produce `format: "media-tracker-backup"` y `schemaVersion: 6`, sin secretos.
- Crear `fixtures/backups/v6.json`.
- Prueba: todos los respaldos congelados (v1 a v6) se importan.
- [ ] Commit `feat(shared): backup format v6`.

## PR 1.3 · `feat/media-local-db`

### Tarea 3.1: `apps/web` mínimo

- Vite 8, React 19 y `vite.config.ts`, con las mismas dependencias y la misma estructura que `App_Habit_Tracker/apps/web`.
- La CI añade `pnpm -C apps/web build`.
- [ ] Commit `feat(web): vite app skeleton`.

### Tarea 3.2: Dexie

- **Archivos:** `apps/web/src/db/{db,repo}.ts`.
- Tablas e índices:
  - `items`: `id`, `type`, `status`, `updatedAt`, `normalizedTitle` y `*externalKeys`;
  - `lists`;
  - `list_entries`: `id`, `listId` e `itemId`;
  - `collections`;
  - `collection_entries`: `id`, `collectionId` y `childId`;
  - `duplicate_dismissals`;
  - `settings`;
  - `outbox`.
- Cada escritura va en una transacción que actualiza `updatedAt` y encola en la *outbox*.
- Pruebas con `fake-indexeddb`.
- [ ] Commit `feat(web): dexie schema and repositories`.

### Tarea 3.3: aplicar el plan de importación

- `applyImportPlan(plan)` se ejecuta en una sola transacción: o entra todo o no entra nada.
- [x] Commit `feat(web): apply import plans atomically`.

## PR 1.4 · `feat/media-ui-shell`

### Tarea 4.1: estilos

- `src/styles/{global,estante,fotograma,portada}.css`, con los tokens `--p-*` de `direcciones.html` y las fuentes de Fontsource del ADR 0010.
- Prueba unitaria que recalcula el contraste desde los tokens: 4,5:1 o más en las 6 combinaciones.
- [ ] Commit `feat(web): three visual styles`.

### Tarea 4.2: navegación

- `react-router`.
- Pestañas en el iPhone: Disfrutando, Biblioteca, Planificador y Bitácora. Barra lateral en anchos de 900 px o más.
- Planificador y Bitácora se llenan en la PR 1.8.
- [ ] Commit `feat(web): app shell and navigation`.

### Tarea 4.3: componente de progreso

- `<Progress units />`: una unidad por paso hasta 40, y barra continua con más pasos, páginas o porcentaje. Lleva `aria-label` y respeta el movimiento reducido.
- [ ] Commit `feat(web): progress component in three styles`.

### Tarea 4.4: estados de error

- *Error boundary*.
- Si IndexedDB no está disponible, se muestra un aviso con qué hacer.
- La carga tiene un tiempo máximo de 10 s.
- [ ] Commit `feat(web): error and unavailable-storage states`.

### Tarea 4.5: Ajustes

- Estilo (los tres o «Rotar cada semana»), pestañas visibles, importar y exportar.
- [ ] Commit `feat(web): settings`.

## PR 1.5 · `feat/media-add-by-type`

- [ ] **5.1** Botón + con una hoja (iPhone) o un menú (Mac) de los 12 tipos: Película, Serie, Libro y Videojuego arriba, y los demás debajo. Se puede usar con teclado. Commit `feat(web): add-by-type menu`.
- [ ] **5.2** Formulario a mano por tipo:
  - campos según el tipo (temporadas en las series, páginas en los libros);
  - validación con los esquemas de `shared`;
  - en esta fase, un aviso «La búsqueda llega pronto»;
  - commit `feat(web): manual add form per type`.

## PR 1.6 · `feat/media-duplicates`

- [x] **6.1** `findDuplicates(candidate, items, dismissals)` en `shared`. Detecta por clave externa compartida, o por título normalizado, tipo y año. La probabilidad sale `strong` o `probable`. Pruebas con los 40 pares de la sección 7 del documento maestro. Commit `feat(shared): duplicate detection`.
- [ ] **6.2** Aviso al añadir con «Abrir el existente» (acción principal) y «Añadir igual». Commit `feat(web): duplicate warning on add`.
- [ ] **6.3** Lista «Posibles duplicados» en Biblioteca, con «No son duplicados» (crea un `duplicate_dismissal`) y «Fusionar». Commit `feat(web): possible duplicates list`.
- [ ] **6.4** Fusión asistida:
  - eliges qué conservar campo por campo;
  - las entradas de listas y sagas pasan al que queda;
  - el otro se borra lógicamente;
  - nada se fusiona sin confirmar.

  Commit `feat(web): assisted merge`.

## PR 1.7 · `feat/media-core-screens`

- [ ] **7.1** Disfrutando:
  - lo que está en curso;
  - la tarjeta de saga raíz con «libro N de M» y el siguiente;
  - «+1» o «+10 páginas» según el tipo.

  Commit `feat(web): enjoying screen`.
- [ ] **7.2** Biblioteca: buscar, filtrar por tipo y estado, y ordenar. Las Listas normales e inteligentes usan los filtros trasladados. Commit `feat(web): library and lists`.
- [ ] **7.3** Detalle:
  - progreso con temporadas;
  - calificación, notas y etiquetas;
  - sus sagas, y las sagas a mano (crear, añadir, reordenar con botones accesibles);
  - el «+1» no se pierde ni se repite con un doble toque.

  Commit `feat(web): item detail`.
- [ ] **7.4** Detalle de saga: árbol, orden completo y `plannedCount` editable. Commit `feat(web): saga detail`.
- [ ] **7.5** Importar con vista previa del plan (añade, actualiza, omite y posibles duplicados), y exportar v6. Commit `feat(web): import preview and export`.

## PR 1.8 · `feat/media-planner-stats`

Paridad con la app actual, para que no pierdas nada al cambiarte. Los recordatorios con notificación llegan con la PWA (fase 4) y Electron (fase 5). Los próximos episodios llegan con TMDB (fase 2).

- [x] **8.1** Trasladar `planner.ts` y `stats.ts` con sus pruebas. Commit `feat(shared): port planner and stats`.
- [ ] **8.2** Planificador: los mismos grupos de hoy (Vencidos, Hoy, Mañana, Esta semana, Más adelante y Sin fecha), con fecha y hora por elemento. Commit `feat(web): planner`.
- [ ] **8.3** Bitácora, Estadísticas y Tu año, con los mismos cálculos de hoy. Commit `feat(web): logbook, stats and year in review`.

## PR 1.9 · `test/media-e2e-core`

- [ ] **9.1** Playwright en Chromium y WebKit, con viewports de iPhone 15 y de Mac (1440 × 900).
- [ ] **9.2** Flujos:
  - importar `v5.json`;
  - añadir una película a mano;
  - ver el aviso de duplicado;
  - marcar un episodio;
  - ver «libro 5 de 7»;
  - exportar y volver a importar sin cambios.
- [ ] **9.3** axe sin hallazgos graves en cada pantalla, en 3 estilos × 2 modos.
- [ ] **9.4** La CI corre los E2E en Chromium. WebKit corre en local antes de cerrar la fase.

## Dependencias nuevas (se aprueban antes de añadirlas)

Versiones exactas, las mismas de Constancia cuando ya las usa:

| Paquete | Versión | Dónde | Para qué |
| --- | --- | --- | --- |
| `zod` | 4.6.7 | shared | Esquemas |
| `react`, `react-dom` | 19.3.1 | web | Interfaz |
| `react-router` | 8.5.0 | web | Navegación |
| `dexie` | 4.4.6 | web | IndexedDB |
| `dexie-react-hooks` | 4.4.0 | web | `useLiveQuery` |
| `@fontsource-variable/bricolage-grotesque`, `literata`, `archivo`, `schibsted-grotesk` | 5.3.0 | web | Fuentes (ADR 0010) |
| `vite` | 8.3.5 | web (dev) | Build |
| `@vitejs/plugin-react` | 6.1.2 | web (dev) | React en Vite |
| `@types/react`, `@types/react-dom` | 19.3.0 | web (dev) | Tipos |
| `@testing-library/react`, `dom`, `user-event` | 16.3.3, 10.4.2 y 14.6.8 | web (dev) | Pruebas de componentes |
| `jsdom` | 30.1.3 | web (dev) | Pruebas |
| `fake-indexeddb` | 6.2.5 | web (dev) | Pruebas de Dexie |
| `@playwright/test` | 1.64.1 | web (dev) | E2E |
| `@axe-core/playwright` | 4.14.0 | web (dev) | Accesibilidad |
| `eslint-plugin-react-hooks` | 7.1.1 | raíz (dev) | Lint de React |

Cambios respecto del plan general:
- `uuid` sale de la lista, porque Constancia ya resuelve UUID v5 con `crypto.subtle`.
- `vite-plugin-pwa` pasa a la fase 4, donde se instala la PWA.
- El escáner de secretos en la CI queda como decisión aparte.

## Cómo se cierra la fase

1. Las 9 PR fusionadas y la CI en verde.
2. Revisión independiente de Opus sobre `app/Media_Tracker`.
3. Resumen con evidencia: capturas en los 3 estilos y el resultado de importar un respaldo sintético grande.
4. Tu aprobación y la etiqueta `media-tracker/phase-1-ok`.
