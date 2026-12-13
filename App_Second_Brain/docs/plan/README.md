# Plan de implementación (diciembre de 2026)

Cada rama sale de `app/second_brain` y vuelve por PR, con TDD, CI en verde y commits pequeños. Las fases conservan su número original, pero **cambia el orden**: la captura y la voz van antes que la app de escritorio, para que puedas usar el sistema lo antes posible (desde Claude y el CLI). Alcance y recortes: ADR 0007.

| Fechas | Fase | Ramas (una PR cada una) | Termina cuando |
| --- | --- | --- | --- |
| 13–14 dic | 0 · Cierre | `docs/phase-0-decisions` | Fusionas esta PR y confirmas el Atajo (ADR 0004) |
| 15–17 dic | 1 · Vertical slice | `feat/shared-note-schema` (Zod, ULID) · `feat/core-vault` (escritura atómica, `verify`) · `feat/core-index` (FTS5, `reindex`) · `feat/cli-capture` · `feat/mcp-read-tools` · `test/eval-v0` (conjunto de oro en el CI) | Claude Code responde citando notas sintéticas |
| 18–20 dic | 2 · Documentos y búsqueda híbrida | `feat/ingest-markitdown` (Python con `uv`, aislado) · `feat/import-markdown` (tus 4 documentos) · `feat/embeddings` · `feat/hybrid-search` · `test/malicious-files` | recall@5 ≥ 80 % en el CI; revisión independiente de la ingesta |
| 21–23 dic | 4 + 5 · Voz y captura | `feat/icloud-inbox` (vigila la carpeta del Atajo) · `feat/transcription` (whisper.cpp) · `feat/mcp-proposals` · `docs/shortcut-guide` | Una nota de voz del botón de acción llega transcrita y consultable en menos de 3 min |
| 24–28 dic | 3 · App de escritorio | `feat/desktop-shell` (Electron endurecido) · `feat/desktop-inbox-notes` · `feat/desktop-search` · `feat/desktop-proposals` · `feat/theme-fichero` · `feat/theme-recorrido` · `feat/theme-margen` | E2E con Playwright y revisión de accesibilidad |
| 29–30 dic | 6 · Endurecimiento | `test/threat-model-check` · `docs/runbook` · `test/backup-restore` | Modelo de amenazas punto por punto; revisión independiente de MCP y Electron; respaldo restaurado |
| 31 dic | 7 · Pulido | según lo que quede | README con capturas; ADR al día |

## Qué necesito de ti en cada fase
- Revisar y fusionar cada PR (idealmente el mismo día) y decir "ok" al cierre de cada fase para la etiqueta `phase-N-ok`.
- Fase 1: registrar el servidor MCP con el comando que te daré y hacerle 4 preguntas.
- Fase 4: grabar los 3 guiones y correr `bench.py` (unos 40 min) para confirmar el modelo de Whisper.
- Fase 2: exportar tus 4 documentos de Claude a Markdown.
- Fase 6: comprar o designar el disco para Time Machine y probar una restauración.
