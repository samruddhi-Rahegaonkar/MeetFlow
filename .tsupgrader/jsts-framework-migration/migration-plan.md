# MeetFlow frontend migration plan

Source and target are implemented in the same package and repository root. Preserve the Express/Socket.IO backend and evolve the frontend from static vanilla JavaScript to React + TypeScript + Vite, Tailwind, shadcn-style components, Motion, and a lightweight optional Three.js landing visual.

| ID | Work item | Source evidence | Target design | Dependencies | Validation | Status |
|---|---|---|---|---|---|---|
| 1 | Establish source baseline and AI behavior tests | `package.json`, `server/ai.js`, `server/index.js` | Repeatable Vitest coverage and runtime HTTP probe before UI edits | None | `typescript_validate_runtime` baseline | complete: 2 source AI tests passed; source HTTP probe returned 200 |
| 2 | Install target foundation | `package.json`, `package-lock.json` | React, React DOM, TypeScript, Vite, Tailwind, component utilities and icons; configure aliases and proxy | 1 | npm install, TypeScript check, Vite build | complete |
| 3 | Create landing and authentication UI | `public/app.js`, `public/index.html`, `public/style.css` | Responsive marketing page, polished sign-in/register, accessible notifications | 2 | Component tests/build and manual landing-to-registration check | complete |
| 4 | Migrate dashboard and meeting detail | Existing `dashboard`, `detail`, task/notification interactions in `public/app.js` | Typed React pages/components using the existing API | 2 | Type-check, production build, and API behavior tests | complete |
| 5 | Migrate live meeting experience | `public/room.js`, Socket.IO events in `server/index.js` | Preserve WebRTC, screen share, chat and consent recording with React lifecycle cleanup | 2 | Type-check and production build; camera/WebRTC end-to-end testing remains device/network dependent | complete |
| 6 | Design system, motion, and landing visual | `public/style.css` | Tailwind tokens, local shadcn-style accessible primitives, restrained Motion and lazy Three.js visual with fallbacks | 2, 3 | Production build; reduced-motion/mobile safeguards implemented | complete |
| 7 | Connect development and production serving | `server/index.js`, package scripts | `npm run dev` with Vite API/socket proxy; unchanged `npm start` serves Vite `dist/` | 2-6 | Standalone runtime validation and exact `npm start` HTTP probes | complete |
| 8 | Cut over and remove old frontend | `public/app.js`, `public/room.js`, `public/style.css` | Remove vanilla application scripts and obsolete CSS once parity passes; retain the linked PWA manifest | 3-7 | Final standalone runtime validation and behavior tests | complete |

## Contract changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Production `start` | Express direct startup | Keep `npm start`; Express serves Vite production output | Preserve existing deployment invocation | Make Vite the production server was rejected | Final start and HTTP probe | preserved |
| Development server | None | Add Vite HMR server and API/socket proxy | Needed by Vite development workflow | No HMR or separate proxy configuration | Dev-server readiness and API proxy probe | approved change |
| Production build | None | Vite creates `dist/` | Required to bundle TSX/CSS | Runtime transpilation was rejected | `npm run build` | approved change |
| Runtime floor | `>=22.13` | `>=22.13` | Target works within existing Node contract | Raising Node is unnecessary | Run build/start under current Node 22.24; minimum-runtime execution remains required by final skill gate | preserved |
| Frontend implementation | Vanilla JS | React + TypeScript | User explicitly requested full product-level UI implementation | CSS-only restyle was rejected | Tests, type-check, build, runtime validation | approved change |
| Styling and interaction libraries | CSS | Tailwind, local shadcn-style primitives, Motion, Lucide, lazy-loaded Three.js core | User explicitly requested modern product UI stack | Hosted CDN runtime and eager 3D runtime rejected | Production build and focused UI checks; Three.js remains a deferred route asset | approved change |
| Server/API/socket behavior | Existing routes and events | Preserved | Backend data and clients depend on these | Backend rewrite rejected | API/socket integration validation | preserved |

## Final validation

- Standalone runtime plan: **6 passed, 0 failed** (5 UI/AI tests, type-check, production build, production home, PWA manifest, and unauthenticated dashboard response).
- The exact `npm start` command also served the home page and manifest with HTTP 200 and correctly returned HTTP 401 for the protected dashboard.
- Browser inspection verified the landing-to-registration route and the accessible registration fields. Browser-recording preparation timed out earlier, so the eval plan uses HTTP probes rather than a recorded Playwright spec.
- Validation ran on Node v22.24.0; Node v22.13 was not separately exercised. Camera/microphone permissions, restrictive-network WebRTC, and live AI-provider calls were not exercised in this environment.
- The production build reports a large-chunk advisory for the lazy Three.js scene (536.92 kB raw, 134.29 kB gzip). The primary application bundle is 377.73 kB raw (125.74 kB gzip).
- A prior dependency audit observed three advisories; dependency remediation was outside this UI migration.

