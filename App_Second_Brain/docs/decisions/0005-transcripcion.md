# 0005 · Transcripción

- **Estado:** Propuesta: se mide en la fase 4 con tus grabaciones
- **Fecha:** 13-12-2026

## Contexto
Transcripción local, más rápida que el tiempo real y sin dejar inutilizable un M1 de 8 GB (spike A).

## Decisión
`whisper.cpp` de Homebrew (usa la GPU con Metal) con `large-v3-turbo-q5_0` (547 MiB, SHA-1 oficial verificado), idioma `es`, pista de vocabulario desde un archivo local ignorado por git, un audio a la vez con `taskpolicy -b`. Los `.m4a` se convierten con `afconvert`.

## Alternativas
`faster-whisper` (solo CPU en Mac, necesita Python); modelos `small` (más rápido, menos preciso) o turbo sin cuantizar (1,5 GiB).

## Consecuencias
Sin Python para transcribir; Python queda solo para MarkItDown. Si la medición de la fase 4 no cumple (WER sin tildes > 15 % o < 3× tiempo real), se cambia de modelo con un ADR nuevo.

## Cómo revertir
Cambiar el modelo es cambiar un archivo descargado; las transcripciones crudas se guardan y se pueden rehacer.
