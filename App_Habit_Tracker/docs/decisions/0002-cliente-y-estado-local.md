# 0002 · Cliente web y estado local

- **Estado:** Aceptada (23-10-2026, PR #18)
- **Fecha:** 23-10-2026

## Contexto

La app tiene que funcionar sin conexión para todo el uso diario (RNF-2). Marcar un hábito o agregar una serie tiene que tardar menos de 100 ms, sin esperar a la red (RNF-1). El mismo código corre en Safari del iPhone (PWA instalada) y dentro de Electron en el Mac.

## Decisión

- **React 19 + Vite 8 + TypeScript.** Una sola SPA que sirve para la PWA y para Electron.
- **IndexedDB con Dexie 4** como fuente de verdad del cliente. La interfaz lee con `useLiveQuery` (`dexie-react-hooks`), así que cualquier escritura local, sea del usuario o de la sincronización, se refleja sola en pantalla.
- Ningún otro manejo de estado global (sin Redux ni Zustand). Lo persistente está en Dexie, y lo efímero en el estado de React.
- **PWA con `vite-plugin-pwa` 2** (Workbox), que es compatible con Vite 8.
- Al abrir la app se llama a `navigator.storage.persist()`, que pide que iOS no borre los datos (ver "Consecuencias").
- Los esquemas de las tablas del cliente salen de los mismos esquemas Zod de `packages/shared`, que también usa el servidor.
- **Gráficos:** la librería se decide en la fase 3, midiendo el tamaño del bundle. Las candidatas son Recharts 3 y SVG propio.
- **Enrutador:** se decide al comienzo de la fase 1, con su documentación a la vista.

## Alternativas

- **SQLite en WASM (OPFS).** Es más potente para consultas, pero el soporte de OPFS en iOS y la complejidad de los workers no se justifican con este volumen de datos.
- **`localStorage`.** Es síncrono, tiene poco espacio y no tiene índices. No sirve para el historial ni para el gym.
- **Dexie Cloud.** Se evalúa en el ADR 0006 como alternativa de sincronización.

## Consecuencias

- **Límite de iOS: almacenamiento.** WebKit puede borrar los datos de un sitio si no se usa por un tiempo o si el teléfono se queda sin espacio, salvo que el sitio esté en "modo persistente". Ese modo se concede por heurística, por ejemplo cuando la web está instalada en la pantalla de inicio. Lo mitigamos de tres formas: instalar la PWA, pedir `persist()` y tener el servidor como respaldo. Si el teléfono borrara los datos, se recuperan con una sincronización completa; lo único que se perdería es lo que aún no se sincronizó.
- **Límite de iOS: sincronización en segundo plano.** Safari no implementa Background Sync (`SyncManager`). La sincronización corre solo con la app abierta: al abrirla, al volver a ella y al recuperar la conexión.
- Las pruebas de la lógica de datos usan `fake-indexeddb` en Vitest. Esa dependencia de desarrollo se revisa al agregarla en la fase 1.

## Actualización 13-12-2026 (fase 4)

- **El service worker se genera con `vite-plugin-pwa` 2.0.0 en modo `generateSW`.**
  - Guarda todo el *build* y los subconjuntos latinos de las fuentes de los tres estilos, así que se puede cambiar de estilo sin conexión.
  - Las navegaciones responden con la app desde la caché, salvo las de `/api/`, que siempre van a la red.
- **La actualización espera** (`registerType: 'prompt'`): la versión nueva se activa cuando se cierran todas las ventanas de la app, para que nunca se recargue en medio de un entrenamiento.
- **El registro es un `<script defer>`** (`injectRegister: 'script-defer'`): la CSP lo permite sin cambios y no hace falta `workbox-window`. Ese paquete llega con el aviso de versión nueva (resto de la fase 4).
- **El manifest es un archivo propio** (`public/manifest.webmanifest`, con `manifest: false` en el plugin). Los íconos se generan desde un SVG con un script.
- Guía para instalarla: [`../instalar-en-iphone.md`](../instalar-en-iphone.md).

## Actualización 13-12-2026 (aviso de versión nueva, PR #80)

Cambia dos puntos de la actualización anterior:

- **La versión nueva se ofrece con un aviso.** Sigue esperando (`registerType: 'prompt'`), pero la app muestra "Hay una versión nueva de Constancia." con **Actualizar**, que la activa y recarga, y **Después**, que la deja esperando hasta que se cierre la app. Nunca recarga sola.
- **El registro es propio** (`src/app/service-worker.ts`, con `injectRegister: false`), y no el `<script defer>` ni el módulo virtual del plugin. El componente de React del plugin necesita `workbox-window` como dependencia directa, y para esto bastan unas 40 líneas sobre la API del navegador. El `sw.js` generado ya escucha el mensaje `SKIP_WAITING`.
- **La app busca versiones nuevas al volver al frente y cada una hora.** Una app instalada en el iPhone casi nunca navega, y la navegación es cuando el navegador lo revisa por su cuenta.

## Fuentes (consultadas el 23-10-2026)

- Política de almacenamiento de WebKit: https://webkit.org/blog/14403/updates-to-storage-policy/
- Datos de compatibilidad de MDN (`SyncManager`, `PushManager`, `Navigator.vibrate` en Safari iOS): https://github.com/mdn/browser-compat-data
- Registro npm: `dexie` 4.4.6, `dexie-react-hooks` 4.4.0, `vite` 8.3.5, `vite-plugin-pwa` 2.0.0 (`peerDependencies` con `vite ^8.0.0`), `react` 19.3.1.
