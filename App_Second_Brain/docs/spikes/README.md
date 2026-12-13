# Spikes de la fase 0

Código desechable: cada spike vive solo en su rama `spike/*` y no se fusiona. Aquí queda lo que aprendimos.

| Spike | Pregunta | Estado | Decisión que respalda | Rama |
| --- | --- | --- | --- | --- |
| [A · Transcripción](a-transcripcion.md) | ¿Qué motor y modelo transcriben mejor en un M1 de 8 GB? | Script listo; **medición en el Mac pendiente** (pasa a la fase 4) | ADR 0005 (provisional) | `spike/whisper-benchmark` |
| [B · Búsqueda](b-busqueda.md) | ¿Qué búsqueda llega a recall@5 ≥ 80 %? | FTS5 medido (72,7 %); **embeddings pendientes** (pasa a la fase 2) | ADR 0002 | `spike/search-eval` |
| [C · Captura en el iPhone](c-captura.md) | ¿PWA o Atajo? | Investigado; **prueba del Atajo pendiente** (10 min) | ADR 0004 | `spike/iphone-capture` |
| [D · MCP](d-mcp.md) | ¿MCP local por stdio, rápido y seguro? | **Hecho** (18 pruebas; p50 2,8 ms con 10.000 notas) | ADR 0003 | `spike/mcp-stdio` |
| [E · Buzón cifrado](e-buzon.md) | ¿Qué servicio gratis y qué protocolo? | **Hecho** (23 pruebas); queda fuera de la v1 | ADR 0004 | `spike/encrypted-relay` |
