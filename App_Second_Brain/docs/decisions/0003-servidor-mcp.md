# 0003 · Servidor MCP

- **Estado:** Aceptada
- **Fecha:** 13-12-2026

## Contexto
Claude consulta las notas sin API de pago (RF-6) y las notas son contenido no confiable (sección 8). Spike D.

## Decisión
- SDK oficial v2 (`@modelcontextprotocol/server`), transporte **stdio**, sin puertos.
- Herramientas de lectura con `readOnlyHint` y `openWorldHint: false`; escritura solo como **propuestas de metadatos**, apagadas por defecto.
- Toda respuesta con texto de notas va en un sobre JSON con el aviso de contenido no confiable; fragmentos cortos y tope de 6.000 caracteres.
- Registro local sin contenido de notas.
- Sin conector remoto (claude.ai o iPhone) en la v1.

## Alternativas
SDK v1 (más dependencias); conector remoto por túnel (rompe el cifrado de extremo a extremo y expone la bóveda).

## Consecuencias
Desde el iPhone solo se captura. Riesgo residual: exfiltración vía otras herramientas de Claude Code (ver `amenazas.md`).

## Cómo revertir
Quitar el registro con `claude mcp remove`; el servidor no guarda estado propio.
