# 0001 · Estructura y herramientas

- **Estado:** Aceptada (PRs #22 y #28, fusionadas)
- **Fecha:** 23-10-2026

## Contexto
La app vive en el repo público `proyectos_personales`, junto a otras apps. Debe seguir la convención del habit tracker y no filtrar secretos.

## Decisión
`App_Second_Brain/` como monorepo pnpm (workspaces `apps/*`, `packages/*`). Node 24 LTS, pnpm 10.34.7 fijado en `packageManager`, TypeScript 6.0 estricto (typescript-eslint aún no soporta 7), ESLint 10, Prettier 3, Vitest 5. `minimumReleaseAge: 1440`. CI con filtro de rutas y actions fijadas por SHA. gitleaks 8.30.1 (versión y SHA-256 fijados) en el CI sobre todo el historial y en el hook `pre-commit`.

## Alternativas
Repo propio (más limpio, rompe el flujo actual); npm workspaces; TypeScript 7 sin lint con tipos; la action oficial de gitleaks (una dependencia más).

## Consecuencias
Dos `CLAUDE.md` (raíz y app). El hook bloquea commits si gitleaks no está instalado. Pasar a Node 26 o TypeScript 7 es un `chore/` aparte.

## Cómo revertir
`git revert` de las PRs #22 y #28.
