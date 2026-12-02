# Reglas de trabajo en este repo (personas, sesiones de Claude y el agente de Atalaya)

Detalle completo: `docs/flujo-git.md` de Atalaya. Resumen obligatorio:

- **Ramas:** nunca trabajes en `main`. Rama desde `main` actualizado (`git pull --rebase`):
  `fix/<tema>`, `feat/<tema>`, `chore/<tema>`… (el agente: `agente/issue-<N>`). Una cosa por rama.
- **Commits:** Conventional Commits, `tipo(alcance): descripción` (minúscula, imperativo, sin punto, ≤ 72).
  Cuerpo opcional de hasta 3 viñetas. Sin párrafos ni razonamientos.
- **Versión:** la decide el título de la PR al fusionar: `feat` → minor · `fix`/`perf`/`data` → patch ·
  `tipo!` o `BREAKING CHANGE:` → major · `chore`/`docs`/`ci`/`test`/`refactor` → ninguna.
  No toques los números de versión: los sube el release (al fusionar, o al pulsar «Publicar» si la app
  tiene `[release] mode = "manual"`).
- **PR:** título con el mismo formato (es la nota pública de la versión). Cuerpo: `Closes #N`, **Causa**,
  **Cambio**, **Pruebas**, una línea cada uno. Solo se fusiona con la CI en verde.
- **Pruebas:** las de `[[checks]]` en `atalaya.toml`; ejecútalas antes de abrir la PR.
- **No tocar:** `.github/`, `atalaya.toml`, claves de firma y las rutas de `forbidden_paths` de `atalaya.toml`.

## Este repo (Próxima, academia RPO)
- `app/`: web (Vite + React + TS). `cd app && npm test` (física, calibración de retos, KaTeX, ejercicios y katas con Python) y `npm run build`.
- `android/` + `build.sh`: APK sin Gradle (`SKIP_WEB=1 bash build.sh` reutiliza `app/dist`). La versión la suben los releases: no la toques.
- Contenido en español. Cada lección nueva necesita su entrada en `data/symbols.ts`, guía de sus simulaciones en `data/guides.ts` y 2 generadores en `data/exercises.ts` (los tests lo exigen).
- El contenido es público (web y APK): nada privado (ubicaciones, datos del trabajo, nombres).
