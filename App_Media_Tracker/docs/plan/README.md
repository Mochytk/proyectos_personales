# Plan por fases · Media Tracker

Plan del 25-11-2026, ordenado según la respuesta 18 de la fase 0. Cada fase termina con:

1. Una PR (o varias) hacia `app/Media_Tracker` con la CI en verde.
2. Una revisión independiente de Opus sobre la rama completa.
3. Un resumen: qué funciona, cómo se probó (con evidencia), qué se decidió y cómo se revierte.
4. **Tu aprobación**, y entonces la etiqueta `media-tracker/phase-N-ok`.

No se empieza la fase siguiente sin tu "ok". `develop` recibe `app/Media_Tracker` cuando tú lo decides, para hacer pruebas. `main` solo recibe la app completa.

**Ejecución:** codifican subagentes Sonnet 5.5 con esfuerzo medio y la skill *ponytail*, en *worktrees* aislados y con TDD. Opus planifica, verifica cada entrega (formato, lint, tipos, pruebas, `test:tz`, auditoría) y abre las PR. Cada fase tiene su plan detallado en `docs/plan/fase-N.md`, escrito antes de empezarla.

## Fase 0 · Descubrimiento

**Estado:** fusionada el 26-11-2026 (#51, #53 y #52), con la CI en verde. Aprobada el 13-12-2026; la etiqueta `media-tracker/phase-0-ok` la creas tú desde GitHub.

| Entrega | Rama | PR |
| --- | --- | --- |
| Documento maestro, ADRs 0001 a 0009, amenazas, arquitectura, modelo de datos, plan y convenciones | `docs/media-phase-0-adrs` | #52 |
| Monorepo vacío con CI | `chore/media-monorepo-setup` | #51 |
| Spike A: fuentes de sagas (Wikidata) | `spike/saga-sources` | #53 |
| Tres direcciones visuales y nombres (página para elegir) | — | — |
| ADR 0010 de identidad visual («Al día»; Estante, Fotograma y Portada) y página de referencia `docs/diseno/direcciones.html` | `docs/media-phase-0-adrs` | #52 |

## Fase 1 · Núcleo local

Plan detallado: [`fase-1.md`](fase-1.md).

Al terminarla, la app funciona en el navegador sin servidor y con tus datos importados.

| Entrega | Rama |
| --- | --- |
| Esquemas Zod y lógica pura trasladada desde `store/*.ts`, con sus pruebas | `feat/media-shared-core` |
| Importador v1 a v5 (respaldos congelados), plan de importación y exportación v6 | `feat/media-legacy-import` |
| Dexie: tablas, índices y transacciones | `feat/media-local-db` |
| Interfaz base con los tres estilos y la rotación; accesibilidad de base (fuentes, contraste, foco, movimiento reducido) | `feat/media-ui-shell` |
| Añadir por tipo (menú y formulario a mano por tipo) | `feat/media-add-by-type` |
| Duplicados: aviso al añadir y al importar, lista de posibles duplicados y fusión | `feat/media-duplicates` |
| Disfrutando, Biblioteca, Listas (normales e inteligentes) y detalle con progreso y temporadas | `feat/media-core-screens` |
| Planificador, Bitácora, Estadísticas y Tu año (paridad) | `feat/media-planner-stats` |
| E2E de Playwright en Chromium y WebKit, con tamaño iPhone y Mac | `test/media-e2e-core` |

**Pendientes de la revisión de la fase 0 que se resuelven aquí:** reemplazar el `MEDIA_KINDS` provisional de `packages/shared` por los 12 tipos reales.

**Dependencias que se piden al empezar:** la tabla de [`fase-1.md`](fase-1.md#dependencias-nuevas-se-aprueban-antes-de-añadirlas), con las versiones de Constancia. Se revisa el origen, la licencia, los scripts y los permisos de cada una. `uuid` ya no hace falta, `vite-plugin-pwa` pasa a la fase 4 y el escáner de secretos en la CI se decide aparte.

## Fase 2 · Servidor y metadatos

| Entrega | Rama |
| --- | --- |
| Worker con Hono, archivos estáticos, cabeceras de seguridad y CSP | `feat/media-worker` |
| Proxy de metadatos (TMDB, RAWG, Open Library) con KV, límite por usuario y validación | `feat/media-meta-proxy` |
| Búsqueda por tipo conectada, portadas y "Actualizar datos" | `feat/media-search` |
| Atribución de TMDB y RAWG | `feat/media-attribution` |
| Guía para crear el Worker, el KV, los secretos y el proyecto de Neon (tú ejecutas los pasos de la cuenta) | `docs/media-cloudflare-setup` |

Hasta la fase 4 (cuenta), el proxy se protege en `preview` con Cloudflare Access o con un token de desarrollo que es secreto del Worker. Si es un token, se escribe en la app al usarla y se guarda solo en ese dispositivo: nunca va dentro del *build* de Vite. Mientras tanto, el límite de peticiones es por token. Se decide en el plan de la fase.

## Fase 3 · Sagas conjuntas

| Entrega | Rama |
| --- | --- |
| Colecciones jerárquicas: árbol, orden completo, ciclos y profundidad | `feat/media-collections` |
| `/api/meta/saga` con Wikidata y sugerencias en el detalle | `feat/media-saga-suggestions` |
| Tarjeta de saga en Disfrutando ("libro 5 de 7") y detalle de saga | `feat/media-saga-ui` |
| Evaluación con 60 obras públicas (sección 7 del documento maestro) | `test/media-saga-eval` |

## Fase 4 · Cuenta, sincronización e iPhone

| Entrega | Rama |
| --- | --- |
| Neon con Drizzle: esquema y migraciones | `feat/media-db-schema` |
| Better Auth con registro cerrado | `feat/media-auth` |
| *Push*, *pull*, `SyncNotifier` y *outbox* | `feat/media-sync` |
| PWA instalable en el iPhone: manifiesto, iconos y guía de instalación | `feat/media-pwa` |
| E2E de sincronización entre dos contextos y pruebas de aislamiento | `test/media-sync-e2e` |

## Fase 5 · Escritorio

| Entrega | Rama |
| --- | --- |
| Electron endurecido que carga `apps/web` | `feat/media-desktop` |
| Menú, atajos, estado de la ventana y barra de menú | `feat/media-desktop-tray` |
| Empaquetado *ad hoc* y guía de instalación | `chore/media-desktop-build` |

## Fase 6 · Paridad restante e ideas pendientes

| Entrega | Rama |
| --- | --- |
| Planificador, recordatorios y próximos episodios | `feat/media-planner` |
| Bitácora, estadísticas y Tu año | `feat/media-stats` |
| Importar desde otras apps (CSV, Letterboxd, Goodreads; Sofa si exporta un formato legible) | `feat/media-import-others` |
| "Qué ver esta noche" y recomendaciones locales | `feat/media-tonight` |
| Reseñas avanzadas: medias estrellas, reseña larga, fechas de inicio y fin, relecturas | `feat/media-reviews` |

## Fase 7 · Endurecimiento y release

- Revisión del modelo de amenazas punto por punto, pruebas de carga del plan gratis y revisión de accesibilidad completa.
- Rama de *release* y despliegue a producción, solo con tu confirmación.
- Importación final de tus datos y retiro de la app actual (`MediaTracker/`), en una PR aparte que tú apruebas.

## Calendario hacia el 31-12-2026 (alcance completo)

El 13-12-2026 pediste el proyecto **completo** antes del 31-12, con todas las fases, la fase 6 incluida, la seguridad y los requisitos no funcionales. No es un MVP. Para que quepa en 18 días, las fases se solapan:
- trabajo independiente en paralelo, con varios subagentes;
- cada fase se cierra igual que siempre: revisión de Opus, resumen con evidencia y tu «ok».

| Fechas | Fase | Lo que necesito de ti |
| --- | --- | --- |
| 13 al 17-12 | 1 · Núcleo local (9 PR) | Nada más: ya aprobaste las dependencias |
| 15 al 19-12 | 2 · Servidor y metadatos | **15-12:** crear el Worker, el KV, las claves nuevas de TMDB y RAWG y el token del *preview*, con la guía `docs/cloudflare-setup.md` (unos 30 minutos) |
| 18 al 20-12 | 3 · Sagas conjuntas | Nada |
| 17 al 22-12 | 4 · Cuenta, sincronización e iPhone | **17-12:** crear el proyecto de Neon y sus secretos (unos 20 minutos). **22-12:** instalar la PWA en el iPhone y probar |
| 21 al 23-12 | 5 · Escritorio | **23-12:** instalar la app en el Mac y probar el menú y la barra |
| 20 al 27-12 | 6 · Todas las ideas pendientes | **26-12:** probar en tu dispositivo con tus exportaciones de Letterboxd o Goodreads (no van al repo) |
| 27 al 30-12 | 7 · Endurecimiento y release | **30-12:** confirmar el despliegue a producción e importar tus datos |
| 31-12 | Margen | Tu prueba final |

**Riesgos:**
- Estas fechas dependen de dos cosas: que puedas hacer los pasos de cuenta en esos días y que las aprobaciones de cierre de fase lleguen dentro de las 24 horas.
- Lo más incierto es la PWA en iOS (almacenamiento y notificaciones) y la prueba de carga del plan gratis.
- Si el 20-12 el calendario se ve en riesgo, te aviso con opciones concretas. Nada se recorta sin que lo decidas.

## Decisiones del 13-12-2026 (antes, preguntas abiertas)

1. Claves nuevas de TMDB y RAWG, solo como secretos del Worker.
2. Sin tu correo en el User-Agent de Open Library.
3. `preview` protegido con un token de desarrollo.
4. Contacto para Wikidata solo si responde 403.
5. Claude Apps queda como nota en el ADR 0009, para probarlo en la fase 5.
