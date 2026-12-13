# Registro de decisiones

Una linea por decision: `AAAA-MM-DD | decision | por que`. Se indexa en MemPalace al minar.

- 2026-10-15 | Una rama por cambio con PR a `develop`; `main` solo al terminar una app completa | Evitar commits directos en `develop` y mantener `main` estable (ver CONTRIBUTING.md)
- 2026-10-15 | MemPalace como palacio local privado, indexando este repo | Poder buscar decisiones y contexto pasado entre sesiones
- 2026-10-23 | Segundo cerebro en `App_Second_Brain/`: monorepo pnpm, Node 24 y TypeScript 6.0, con rama base `app/second_brain` y una PR por rama | Mismas herramientas y flujo que el habit tracker, en el repo público (respuestas 1, 2 y 4 de su fase 0)
- 2026-10-23 | Segundo cerebro: el código de los spikes vive solo en ramas `spike/*`; los informes llegan por PR de documentación | Que el código desechable no se mezcle con el producto (respuesta 3 de su fase 0)
- 2026-10-23 | Segundo cerebro: pnpm con `minimumReleaseAge: 1440` | No instalar versiones publicadas hace menos de un día, que es cuando suelen detectarse los paquetes comprometidos
- 2026-10-23 | Segundo cerebro: gitleaks 8.30.1 en el hook `pre-commit` y en el CI, escaneando todo el historial del repo | El repo es público; versión y SHA-256 fijados, sin actions de terceros
- 2026-12-13 | Segundo cerebro: captura del iPhone por Atajo + iCloud Drive con Protección avanzada de datos; PWA y relay fuera de la v1 | Cifrado de extremo a extremo sin infraestructura propia y 2 toques; cabe en diciembre (ADR 0004)
- 2026-12-13 | Segundo cerebro: tres temas elegibles, Fichero por defecto | Elección de la dueña o dueño del proyecto (ADR 0006)
- 2026-12-13 | Segundo cerebro: v1 en diciembre de 2026, con captura y voz antes que la app de escritorio y lista de recortes | Plazo pedido; no se recorta seguridad, pruebas ni evaluación (ADR 0007)
