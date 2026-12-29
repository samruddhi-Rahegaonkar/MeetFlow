# MeetFlow source inventory

## Scope and baseline

- Repository and package: root directory `/Users/samruddhi/Downloads/meetflow`.
- Source UI: vanilla JavaScript, HTML, and CSS served directly by Express from `public/`.
- Target UI: React + TypeScript + Vite, served in development by Vite and in production from Vite's `dist/` output via Express.
- Backend: Node.js ESM, Express, Socket.IO, `node:sqlite`, JWT auth. Preserve the existing REST and Socket.IO contracts.
- Runtime floor: Node `>=22.13` in `package.json`; host used for inspection: Node `v22.24.0`.
- Source tree includes one HTML entry, one app controller, one meeting-room controller, one stylesheet, one web manifest, and five server modules.
- No source test script or frontend build exists. `package-lock.json` root dependency metadata matched `package.json` before migration.
- Existing project data in `data/` and local `.env` are private runtime state and must never be copied into builds or changed by migration.

## Source behavior

| Area | Source evidence | Observable behavior |
|---|---|---|
| Auth | `public/app.js`, `server/routes.js`, `server/auth.js` | Login/register, JWT bearer auth, organizer/member access control |
| Meetings | `public/app.js`, `server/routes.js` | Schedule meetings, invite by email, dashboard/search, meeting detail |
| Live calls | `public/room.js`, `server/index.js` | WebRTC peer signaling, video/audio, screen sharing, room chat, record/end/leave |
| AI | `server/ai.js`, `server/routes.js` | Whisper transcription and Anthropic report generation from transcript + chat |
| Follow-ups | `public/app.js`, `server/routes.js` | Proposed task approval, assignment, due date, progress, history, notifications |
| Data | `server/db.js` | SQLite persistence for users, meetings, participants, segments, chat, tasks, notices |
| Static entry | `server/index.js`, `public/index.html` | Express serves the existing public directory and Socket.IO client |

## Commands and integration

- `npm start`: `node --env-file=.env server/index.js`; stable production command, must continue to start Express and serve the frontend.
- Node floor declared as `>=22.13`; do not change without explicit approval.
- No CI workflow, container definition, test runner, or build command was found at repository root.
- The baseline browser-recording preparation timed out. Per runtime-validation recording guidance, use HTTP probes; this is not browser-flow evidence.
- A MeetFlow instance was already responsive on port 3000 and was not started or stopped by this workflow.

## Baseline status

State: **pristine source baseline captured** (the only baseline preparation changes were two focused AI tests, the test script/dependency, and opt-in database path configuration; production defaults remain unchanged).

Observed before migration: `npm start` attempted to bind port 3000 but exited with `EADDRINUSE`; a separately-running MeetFlow instance answered `GET /` with HTTP 200. The browser-recording preparation tool timed out; HTTP probe fallback was used, without stopping or reusing the external process. After adding focused tests and a configurable test database path, runtime validation captured `baseline-result.json`: `tests-pass` 2 passed/0 failed and `source-home-serves` HTTP 200 on an isolated port/database. Vitest 4 resolution hit an npm Arborist `edgesOut` error; using compatible Vitest 3.2 resolved it. `npm ci` then succeeded. Audit reported three dependency advisories; dependency security remediation is outside this UI migration.

## Contract changes

| Contract | Source value | Target value | Why required | Alternatives considered | Validation evidence | Approval status |
|---|---|---|---|---|---|---|
| Production startup | `npm start` launches Express directly | Preserve exact command and backend; Express serves built Vite assets | No change is required to startup | Change startup to Vite or a separate frontend server was rejected | Baseline and final runtime validation | preserved |
| Runtime floor | Node `>=22.13` | Node `>=22.13` | No change is required | Raising the floor is unnecessary | Runtime validation uses project Node floor | preserved |
| Frontend dev command | No dev command | Add `npm run dev` for Vite proxy to Express | Target frontend requires a development server | Keep only static Express serving was rejected because it cannot provide Vite/HMR | Validate Vite route and API proxy | approved change |
| Production build | No frontend build; Express serves `public/` | Add Vite build to `dist/`, Express serves `dist/` with public manifest/assets | Required for React/TypeScript bundling | Runtime JSX compilation was rejected | Production build and app startup probes | approved change |
| UI framework | Vanilla JS | React + TypeScript | User explicitly requested a premium full frontend implementation | Incremental vanilla changes cannot meet component/accessibility goals | Type-check, production build, interaction tests | approved change |
| CSS/component system | Handwritten CSS | Tailwind CSS and local shadcn-style components | User explicitly requested Tailwind and shadcn | External hosted component runtime rejected | Build and rendered UI checks | approved change |
| Motion / 3D | CSS-only, no 3D | Motion for React; lazy optional React Three Fiber visual with static/reduced-motion fallback | User explicitly requested motion and 3D | Three.js on all app routes rejected for usability/performance | Build, reduced-motion and mobile checks | approved change |
| API/socket contracts | Existing Express REST and Socket.IO events | Preserve | Existing users and backend depend on these contracts | Backend rewrite rejected | Existing server remains source of API truth | preserved |

