# SupportDesk

SupportDesk is a help desk for one organization. Customers submit and track requests, agents work assigned tickets, and administrators manage the queue and user access. The app includes ticket search and filters, a timeline of comments and status changes, and a dashboard for the support team.

The project uses TypeScript, Next.js, NestJS, PostgreSQL, and Prisma. Jest covers the API and Playwright covers browser workflows.

## Try the demo

Choose **Try the demo** on the sign-in screen to open a temporary customer session with sample tickets. You can open tickets and post comments in your own session. Demo records stay outside the regular support queue. The session expires after eight hours, and new demo visits clean up expired demo data. Use fictional data only.

## Quick start

Start the app with Docker Compose from the project root.

```sh
docker compose up --build --wait
docker compose --profile demo run --rm seed
```

Open [http://localhost:3000](http://localhost:3000). The API applies the database migrations on startup. The second command loads the optional demo accounts and tickets.

If startup fails, check `docker compose ps -a` and `docker compose logs --tail=80 web api`. Stop the app with `docker compose down`. The PostgreSQL volume persists between runs.

### Demo accounts

| Role | Name | Email |
| --- | --- | --- |
| Administrator | Marcos Oliveira | admin@supportdesk.example |
| Support agent | João da Silva | agent@supportdesk.example |
| Customer | Camila Santos | customer@supportdesk.example |
| Customer | Alex Pereira | alex@supportdesk.example |

The shared demo password is `SupportDeskDemo!`. Use these fictional accounts for the local demo.

To try the full workflow, open a ticket as Camila, assign it to João as Marcos, then sign in as João to add a reply and resolve it. Sign back in as Camila to see the complete timeline.

## Run in development

Use Node.js 24 and npm. Start PostgreSQL through Compose or use a local PostgreSQL 17 instance. Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell), then run the following commands.

```sh
docker compose up -d db
npm install
npm run db:generate
npm run db:migrate
```

To load demo data, set `ENABLE_DEMO_SEED=true` in the local `.env` and run `npm run db:seed`. Start the API and web app in separate terminals.

```sh
npm run dev:api
npm run dev:web
```

Use [http://localhost:3000](http://localhost:3000). If you change the web origin, set `APP_ORIGIN` to the exact browser origin. If you change the API address, update `API_INTERNAL_URL` to match. Compose defaults to PostgreSQL on host port `5438` and keeps the Nest API internal to the project network. To change the Compose web port, update both `WEB_PORT` and `APP_ORIGIN`.

For an installation without demo data, register the first administrator's account through the web app. An operator with database access can then run `npm run db:admin -- email@example.com` to promote that customer account. In Compose, the equivalent is `docker compose exec api npm run db:admin -- email@example.com`. Sign in again after promotion. The command grants access to a registered, active customer and revokes their previous sessions.

## Workflow and permissions

| Action | Customer | Agent | Administrator |
| --- | --- | --- | --- |
| Open a ticket | Yes | Yes | Yes |
| View, search, and filter tickets | Own requests | All tickets | All tickets |
| Comment | Own requests | Own requests and assigned tickets | All tickets |
| Change status | — | Assigned tickets | All tickets |
| Assign or clear an agent | — | — | Any ticket |
| Manage roles and account access | — | — | Other users |
| Dashboard scope | Own requests | All tickets | All tickets |

A ticket can be open, in progress, waiting, or resolved. A resolved ticket must reopen before it can move to another working state. An agent with unresolved assignments must have those tickets reassigned or cleared before their role or access can be removed. Assignment and status changes are recorded with the actor and timestamp.

## Architecture

| Path | Contents |
| --- | --- |
| `apps/web` | Next.js App Router UI and same-origin API proxy |
| `apps/api` | NestJS modules for authentication, users, tickets, and dashboard |
| `apps/api/prisma` | PostgreSQL schema, migration, and demo data |
| `apps/api/test`, `e2e` | Jest suites and Playwright browser scenarios |

NestJS validates input and enforces role and ticket ownership checks. Ticket changes and their timeline entries are written in one transaction. Conflicting writes return HTTP 409 so the caller can reload. The dashboard shows status totals, unresolved tickets by priority, seven days of ticket volume in UTC, and average time to resolution.

Passwords use salted scrypt hashes. Sessions use opaque, random tokens in HttpOnly, SameSite cookies. PostgreSQL stores token digests with eight-hour expiration. Login and signup replace the session supplied by that browser. Logout revokes that session, and access changes revoke the affected user's sessions. Browser writes require an exact Origin match.

For an HTTPS deployment, set `APP_ORIGIN` to the public HTTPS origin, choose private PostgreSQL credentials, and provision the administrator without the demo seed. Cookies are Secure automatically for an HTTPS origin. With the default proxy, authentication limits are shared by clients reaching the same proxy address, and rate-limit state is local to the API process.

## API overview

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Check API and database availability |
| `POST /api/auth/register`, `POST /api/auth/login` | Create an account or start a session |
| `POST /api/auth/demo` | Start a temporary customer session with sample tickets |
| `GET /api/auth/me`, `POST /api/auth/logout` | Read or end the current session |
| `GET /api/tickets`, `POST /api/tickets` | Filter, search, sort, or create tickets |
| `GET /api/tickets/:id` | View a ticket and the available actions |
| `GET /api/tickets/:id/activity`, `POST /api/tickets/:id/comments` | Read paginated history or post a comment |
| `PATCH /api/tickets/:id/status`, `PATCH /api/tickets/:id/assignment` | Update ticket status or assign an agent |
| `GET /api/dashboard` | Read metrics and recent tickets in scope |
| `GET /api/users`, `GET /api/users/agents`, `PATCH /api/users/:id` | Admin-only account and agent operations |

List endpoints accept `page` and `limit` (maximum 50). Tickets also support `search`, `status`, `category`, `priority`, `assignment`, and `sort`. Activity accepts the `nextBefore` value from the previous response as `before`. With curl or another API client, send the configured `Origin` header on mutations and use a cookie jar for the session.

## Verification

After installing dependencies and generating Prisma Client, run the following checks.

```sh
npm run lint
npm run typecheck
npm run build
npm test
```

Use `npm audit --omit=dev` after installation to inspect advisories for the resolved runtime dependencies.

Jest integration tests require a separately migrated PostgreSQL database. Create it from the default local Compose database with this command.

```sh
docker compose exec db createdb -U supportdesk supportdesk_test
```

Set `TEST_DATABASE_URL` to the new database. Run `npm run db:migrate` with `DATABASE_URL` temporarily set to that same test URL, restore your original `DATABASE_URL`, then run `npm run test:integration`. The suite creates and cleans up its own fixtures. It checks validation, authentication, ownership, role restrictions, ticket changes, and session revocation.

With a migrated and seeded development database, run the browser tests.

```sh
npx playwright install chromium
npm run build
npm run test:e2e
```

Playwright starts its own API and Next.js processes. Free ports 3000 and 4000 before running it. Use a disposable `DATABASE_URL` with the demo data loaded because the suite creates and updates accounts and tickets. It covers mobile signup, ticket creation, comments, assignment, status changes, and user administration.

The GitHub Actions workflow runs lint, type checking, builds, both Jest suites, and Chromium against PostgreSQL. Failed browser runs retain their reports and traces.
