# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep navigation in App and feature components, use the shared API client, and render accessible loading, empty, success, and error states.
- Logic tier decision: Keep API routes as request/response adapters and implement validation and business behavior in explicit service functions.
- Data tier decision: Use constrained Mongoose models and preserve the existing non-destructive, idempotent seed behavior.
- Activity tracking approach: Validate references and minutes, compute one point per minute, and store the submitted user and team references with occurredAt.
- Team management approach: Require a team name and initialize an empty members array when members are omitted.
- Leaderboard approach: Aggregate activity points by team, sort descending, and assign sequential 1-based ranks.
- Workout suggestions approach: Match by a user's recent activity and fitness goal, include a reason, and return a 404 for unknown emails.

- **Presentation tier:** Keep navigation in `App` and each capability in its feature component. Fetch through the shared API client, and give every page accessible loading, empty, success, and error states. Keep API/business rules out of React and do not add authentication.
- **Logic tier:** Keep `/api` routes as thin request/response adapters and implement behavior in the existing service module. Validate inputs and database references in services, returning deliberate 4xx errors that the existing error middleware can report.
- **Data tier:** Add required fields and appropriate schema constraints to the Mongoose models; default team members to an empty array. Preserve the seed script's non-destructive upsert approach and its reconciliation of a demo user's previous team membership.
- **Activity tracking:** Accept only a valid activity type, positive minutes, and well-formed IDs that resolve to an existing user and team. Store those references, compute points at one point per minute (matching the demo fixtures), and set `occurredAt` when the activity is created. Invalid or missing references must not create an activity or become a 500 cast error.
- **Team management:** List and create teams with their submitted names, mascots, and member IDs. Require a name, keep the members array initialized when omitted, and return created/listed team data through the API contract.
- **Leaderboard:** Sum activity points per team, sort by total points descending, and return `teamName`, `totalPoints`, and sequential 1-based ranks.
- **Workout suggestions:** Find the user by email and use their most recent activity to choose a matching workout focus when possible, falling back to their fitness goal. Include a short reason for the first suggestion; return a deliberate 4xx when the email has no matching user.

## Test plan

- **Data tier:** `npm run test:data --prefix octofit-tracker/backend` checks required model fields/defaults and that seeding is representative, idempotent, and preserves unrelated data. A failure points to schema or seed behavior.
- **API:** `npm run test:api --prefix octofit-tracker/backend` checks activity/team validation and persistence, leaderboard aggregation/ranking, and user-specific workout suggestions. A failure points to service behavior, response shape, or status handling.
- **Frontend:** `npm test --prefix octofit-tracker/frontend` checks rendered API data and accessible loading, empty, and error states on each capability page. A failure points to request wiring or presentation behavior.
- **Backend build:** `npm run build --prefix octofit-tracker/backend` checks backend TypeScript types; a failure points to compile-time errors in the backend.
- **Frontend build:** `npm run build --prefix octofit-tracker/frontend` checks frontend TypeScript and the Vite production build; a failure points to compile-time or bundling errors.

### Baseline (2026-12-22)

Installed dependencies with `npm ci --prefix octofit-tracker/backend` and `npm ci --prefix octofit-tracker/frontend`, then ran `npm test --prefix octofit-tracker/backend` and `npm test --prefix octofit-tracker/frontend`.

- Backend: **8 failed, 1 passed (9 total)**. Four API tests fail: invalid activity/team input currently returns `501`, the leaderboard is empty, and suggestions do not match user activity. Four data tests fail because model fields are not required; the seed preservation/idempotency test passes.
- Frontend: **15 failed (15 total)**. The capability pages do not yet render API data or the required accessible loading, empty, and error states.
- The focused data/API commands and both build commands above remain the implementation verification steps; they were not run for this initial baseline.
