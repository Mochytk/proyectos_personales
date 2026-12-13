# Spike D · Servidor MCP local

**Estado:** hecho en el contenedor (`spike/mcp-stdio`). El registro en tu Claude Code y Claude Desktop pasa a la **demo de la fase 1**, donde se hace igual.

## Resultados

| Medida | Resultado |
| --- | --- |
| Pruebas (incluidas de punta a punta por stdio con el cliente oficial) | 18 de 18 |
| Arranque con 10.000 notas | 489 ms |
| `search_notes` ida y vuelta | p50 2,8 ms; p95 10,5 ms |
| Respuesta más grande (k = 5) | 2.071 caracteres (unos 600 tokens) |

- SDK oficial **v2** (`@modelcontextprotocol/server` 2.3.1, Apache-2.0): solo depende de `zod` y su núcleo.
- `node server.ts` sin compilar (Node 24 ejecuta TypeScript con sintaxis borrable).
- Sobre JSON con aviso de contenido no confiable: una nota maliciosa no puede cerrarlo ni agregar claves (probado).
- Consultas FTS5 reducidas a letras y números entre comillas: los operadores no tienen efecto.

## RF-6.9 (claude.ai y el iPhone)

Un MCP por stdio no funciona en claude.ai ni en la app móvil; exigiría un servidor HTTPS público con OAuth, al que Anthropic se conecta desde su nube. Eso rompe el local-first o expone tus notas a internet. **Fuera de la v1** (ADR 0003).
