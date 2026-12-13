# 0002 · Índice y búsqueda

- **Estado:** Aceptada; el modelo de embeddings se elige en la fase 2
- **Fecha:** 13-12-2026

## Contexto
Meta: recall@5 ≥ 80 % y < 300 ms con 10.000 notas, en un M1 de 8 GB, sin extensiones nativas difíciles de empaquetar (spike B).

## Decisión
- Índice en `node:sqlite` (viene con Node 24): FTS5 con `unicode61 remove_diacritics 2`, consultas reducidas a palabras entre comillas con prefijo.
- Vectores como BLOB y búsqueda por fuerza bruta en JS (7,1 ms con 10.000 vectores de 384 dimensiones).
- Fusión con Reciprocal Rank Fusion y filtro de fechas relativas ("ayer", "la semana pasada").
- El núcleo (`packages/core`) es una librería usada dentro del CLI y del servidor MCP. Pasa a servicio local por socket Unix solo si en la fase 3–4 la RAM lo pide.
- Modelo de embeddings: el que gane en el conjunto de oro (candidatos: `multilingual-e5-small`, `paraphrase-multilingual-MiniLM-L12-v2`; alternativa de runtime: llama.cpp con GGUF).

## Alternativas
`better-sqlite3` (binario nativo distinto para Node y Electron); `sqlite-vec` (antes de 1.0); solo FTS5 (72,7 %, no llega a la meta).

## Consecuencias
Sin módulos nativos para el índice. transformers.js pesa ~500 MB en `node_modules`; se reevalúa en la fase 2.

## Cómo revertir
El índice es derivado: cambiar de motor es reconstruirlo desde la bóveda.
