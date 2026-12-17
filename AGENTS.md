<!-- bmad:context -->
<!-- Verified 2026-12-17 against c05e9f0. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## 3DCellForge

Interactive 3D cell viewer and image-to-3D generator. React 19, Vite, React Three Fiber, plus a plain Node API in `server.mjs` (Tripo cloud, Hunyuan3D local backup). Planning output lives in `_bmad-output/`.

## Policy

- Never put API keys in `src/` or commit `.env.local`; keys are read server-side by `server.mjs` only. Add new variables to `.env.example`.

## Where things are

- App state: `src/App.jsx` (~400 lines); UI panels: `src/components/`; 3D scene: `src/scene/`; constants: `src/data/`; pure helpers and API calls: `src/lib/`; API server: `server.mjs`.
- Hunyuan base64 models are cached in `.generated-models/` (gitignored), not `public/`.

## Running and verifying

- Run both `npm run dev:api` (port 8787) and `npm run dev`; the frontend calls `http://127.0.0.1:8787` unless `VITE_MODEL_API_BASE` is set.
- There is no test suite or CI; verify with `npm run lint` and `npm run build`.

<!-- /bmad:context -->
