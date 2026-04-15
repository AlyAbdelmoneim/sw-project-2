# Study Buddy — Milestone 2 backend

Microservices (Node.js + Express + Prisma + Neon PostgreSQL) with **Kafka** events and a **GraphQL BFF gateway** (Apollo Server) that proxies to internal REST APIs.

## Prerequisites

- Node.js 20+
- Docker (for local Kafka) or a reachable Kafka cluster
- Seven Neon (or other PostgreSQL) databases — **one `DATABASE_URL` per service**

## Install

```bash
cd study-buddy-backend
npm install
```

Generate Prisma clients (required after install or schema changes):

```bash
for d in services/user services/profile services/availability services/matching services/session services/notification services/messaging; do
  (cd "$d" && npx prisma generate)
done
```

Apply migrations (set each service’s `DATABASE_URL` first):

```bash
cd services/user && DATABASE_URL="..." npx prisma migrate deploy && cd ../..
# repeat for each service directory
```

## Environment

Copy [`.env.example`](.env.example) to `.env` at the repo root for a consolidated reference (optional). Each **service** loads `DATABASE_URL` and `JWT_SECRET` from its own directory (see each folder’s `.env.example`).

Minimum per process:

| Service        | Port | Env vars |
|----------------|------|----------|
| user           | 3001 | `DATABASE_URL`, `JWT_SECRET`, optional `KAFKA_BROKERS` |
| profile        | 3002 | same pattern |
| availability   | 3003 | same |
| matching       | 3004 | same |
| session        | 3005 | same |
| notification   | 3006 | same |
| messaging      | 3007 | same |
| gateway        | 4000 | `JWT_SECRET`, `SERVICE_*_URL` overrides optional |

## Kafka (local)

```bash
docker compose up -d
```

Use `KAFKA_BROKERS=localhost:9092`. Services still run if Kafka is omitted (producers/consumers no-op or skip).

Topics are created automatically on first produce (`auto.create.topics.enable` default in dev images).

## Run the backend in Docker

If each service already has its own `.env` file with a valid Neon `DATABASE_URL`, you can run the full backend stack in containers:

```bash
cd study-buddy-backend
docker compose --profile app up -d --build
```

Or via npm:

```bash
npm run docker:app:up
```

What this does:

- Reuses each service's local `.env` file via Compose `env_file`
- Overrides `KAFKA_BROKERS` inside containers to `kafka:29092`
- Overrides the gateway's `SERVICE_*_URL` values to internal Docker hostnames
- Runs `prisma migrate deploy` before each service starts

If Kafka fails to start due to a stale Zookeeper state (e.g. after an unclean shutdown), wipe volumes and restart:

```bash
docker compose down -v && docker compose --profile app up -d
```

If you need to force a clean rebuild of all images (e.g. after changing `tsconfig` or Dockerfiles):

```bash
docker compose build --no-cache && docker compose --profile app up -d
```

Useful commands:

```bash
docker compose --profile app logs -f
docker compose --profile app down
```

The plain `docker compose up -d` command still starts only Kafka + Zookeeper for local non-Docker development.
## Run services (development)

### One command (all services + gateway)

1. Put a `.env` file in **each** of `services/user`, `services/profile`, `services/availability`, `services/matching`, `services/session`, `services/notification`, `services/messaging`, and `gateway` (see each folder’s `.env.example`). Each service loads `.env` from its own directory.
2. From `study-buddy-backend`:

```bash
npm install   # adds dev dependency `concurrently` on first run
npm run dev:all
```

Or use the shell wrapper:

```bash
chmod +x scripts/run-backend.sh   # once
./scripts/run-backend.sh
```

This starts user → messaging on ports **3001–3007** and the GraphQL gateway on **4000**. Logs are prefixed and colored; **Ctrl+C** stops every process (`-k`).

### Separate terminals (manual)

From `study-buddy-backend`, in separate terminals:

```bash
cd services/user && DATABASE_URL=... JWT_SECRET=dev KAFKA_BROKERS=localhost:9092 npm run dev
cd services/profile && ...
cd services/availability && ...
cd services/matching && ...
cd services/session && ...
cd services/notification && ...
cd services/messaging && ...
cd gateway && JWT_SECRET=dev npm run dev
```

Build production output:

```bash
npm run build --workspaces --if-present
```

## GraphQL gateway

Endpoint: `http://127.0.0.1:4000/graphql`

Send header `Authorization: Bearer <token>` for protected operations.

### Example flow

**1. Register**

```graphql
mutation {
  register(
    input: {
      email: "alice@uni.edu"
      password: "secret123"
      name: "Alice"
      university: "Example U"
      academicYear: "2026"
    }
  ) {
    token
    user { id email name }
  }
}
```

**2. Login** (same response shape)

```graphql
mutation {
  login(input: { email: "alice@uni.edu", password: "secret123" }) {
    token
    user { id }
  }
}
```

**3. Update profile** (Bearer token)

```graphql
mutation {
  updateProfile(
    input: {
      studyPace: "steady"
      studyMode: "online"
      groupSize: 3
      studyStyle: "discussion"
      courses: [{ code: "CS101", name: "Intro CS" }]
      topics: [{ label: "Graph algorithms" }]
    }
  ) {
    id
    courses { code name }
  }
}
```

**4. Add availability**

```graphql
mutation {
  createAvailabilitySlot(
    input: { dayOfWeek: 2, startMinutes: 600, endMinutes: 720 }
  ) {
    id
  }
}
```

**5. Recommendations**

```graphql
query {
  recommendedStudyBuddies {
    matchedUserId
    score
    explanations
  }
}
```

**6. Sessions & notifications**

Use `createStudySession`, `joinStudySession`, `notifications`, etc. (see schema in [`gateway/src/schema.ts`](gateway/src/schema.ts)).

### Troubleshooting: empty `notifications`

Notifications are **only created when the notification service consumes Kafka events** (not from GraphQL alone).

1. **`KAFKA_BROKERS`** must be set on **matching**, **profile**, **availability**, **session**, **messaging** (producers), and **notification** (consumer). If notification logs `KAFKA_BROKERS not set`, it will never insert rows.
2. **Docker Kafka** must be running (`docker compose up -d`) and brokers reachable from your machine (`localhost:9092` with the default compose file).
3. **Match notifications** are produced only when the match **score** is at least **`MATCH_NOTIFY_MIN_SCORE`** in the matching service (default **15** after a recent change; was 25). If both users only share one course and have no overlapping availability, the score can still be low—add overlapping slots or shared topics, or lower `MATCH_NOTIFY_MIN_SCORE` in `services/matching/.env`.
4. **Consumer offset**: the consumer reads **new** messages only (`fromBeginning: false`). Events emitted **before** the notification service subscribed are skipped. **Fix:** run `updateProfile` again (or change availability) on a user **after** all services are up so matching publishes again; or set `KAFKA_FROM_BEGINNING=true` once on the notification service (can duplicate rows on restart—dev only).
5. **Buddy / session notifications**: use `sendBuddyRequest` or `createStudySession` (with another participant) to generate `BuddyRequestCreated` / session events without relying on match score.

## Event envelope (Kafka)

All events share this JSON shape:

```json
{
  "eventName": "UserPreferencesUpdated",
  "timestamp": "2026-04-14T12:00:00.000Z",
  "producer": "profile-service",
  "correlationId": "550e8400-e29b-41d4-a716-446655440000",
  "payload": { "userId": "…", "courses": [], "topics": [] }
}
```

More examples: [`docs/event-examples.md`](docs/event-examples.md).

## Submission checklist

- [ ] All seven services + gateway build (`npm run build` per workspace).
- [ ] Migrations applied on Neon for each database.
- [ ] Kafka running for demo; show GraphQL + at least one event flow (e.g. profile update → match notification).
- [ ] Zip **without** `node_modules` / `dist` / `**/src/generated` if you regenerate Prisma in CI.

## Architecture

- **REST** per service, **JWT** validated in each service for protected routes.
- **GraphQL gateway** is the single public API for the frontend; it forwards `Authorization` and `x-correlation-id`.
- **Matching** maintains denormalized snapshots from Kafka and rule-based scores (0–100).
- **Notification** consumes `matching.signals` and `sessions.lifecycle`.
