# Spike B · Búsqueda

**Estado:** conjunto de oro y texto completo medidos; **embeddings pendientes** porque este entorno no llega a `huggingface.co`. El código está listo en `spike/search-eval` (13 pruebas) y se corre en la fase 2.

## Conjunto de oro inicial

57 notas sintéticas y 33 preguntas: sinónimos (15), errores de transcripción (5), notas cortas (3), fechas relativas (3), jerga en inglés (2), tildes (2), pregunta en español sobre nota en inglés (2) y general (1), con distractores. Pasa al producto en la fase 1 (`eval/`).

## Resultados

| Método | recall@5 | MRR | p50 |
| --- | --- | --- | --- |
| FTS5 (`unicode61 remove_diacritics 2`, prefijos) | **72,7 %** | 0,60 | 0,3 ms |
| FTS5 + palabras vacías | 69,7 % | 0,51 | 0,1 ms |
| FTS5 + palabras vacías + fechas relativas | 72,7 % | 0,56 | 0,1 ms |

Por categoría, FTS5 resuelve tildes, jerga, fechas y palabras exactas al 100 %, pero falla en **sinónimos (60 %)** y en **español sobre notas en inglés (50 %)**: no llega a la meta de 80 % sin embeddings.

**Escala, 10.000 notas:** FTS5 p50 7,9 ms; búsqueda vectorial por fuerza bruta en JS (384 dimensiones) p50 7,1 ms. Ambas muy bajo 300 ms y **sin extensiones nativas** (ni `sqlite-vec`).

## Recomendación (ADR 0002)

`node:sqlite` con FTS5 + vectores en BLOB con búsqueda por fuerza bruta + fusión RRF. Modelo de embeddings: se elige en la fase 2 entre `multilingual-e5-small` y `paraphrase-multilingual-MiniLM-L12-v2` con el conjunto de oro. Ojo: transformers.js arrastra unos 500 MB (`onnxruntime-node` 288 MB); la alternativa a medir es llama.cpp con modelos GGUF, que ya llega con `whisper.cpp` en Homebrew.
