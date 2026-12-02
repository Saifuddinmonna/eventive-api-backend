# 🎉 EventHive API

> **Event & Ticket Booking Platform** – a modular backend for managing community events, ticket reservations with seat-count inventory, and role-based event organization.

| **Item** | **Link** |
| :-- | :-- |
| **Live API** | [https://eventive-api-backend.vercel.app](https://eventive-api-backend.vercel.app) |
| **GitHub Repo** | [https://github.com/Saifuddinmonna/eventive-api-backend](https://github.com/Saifuddinmonna/eventive-api-backend) |
| **Interview Video 1** | 1 [SQL Injection & Parameterized Queries](https://drive.google.com/file/d/1qpD8q7LDusC6fJGhVn_ib_SHM-j3rS96/view?usp=sharing) |
| **Interview Video 2** | 1 [Database Connection Pooling](https://drive.google.com/file/d/1szAbtD22sOx0qwvaqmajRX2iBLmyBObs/view?usp=sharing) |

Base path of every endpoint: **`/api/v1`**


## 📌 Overview

EventHive lets **organizers** publish events and **attendees** book tickets for them.

- Attendees register, browse/search events, book tickets (seat availability and price are calculated automatically), view their booking history and cancel bookings.
- Organizers can do everything an attendee can (except book their **own** events) and additionally create, update and delete their own events.
- Seat inventory is kept consistent with PostgreSQL transactions and row locks, so two people can never buy the last seat at the same time.

## 🛠️ Tech Stack

| Technology | Usage |
| :-- | :-- |
| Node.js 22 / 24 (LTS) | Runtime |
| TypeScript (strict mode) | Language |
| Express 5 | HTTP framework (async errors are forwarded to the error middleware automatically) |
| PostgreSQL + `pg` (`Pool`) | Database, **raw parameterized SQL only – no ORM** |
| bcrypt | Password hashing (10 salt rounds) |
| jsonwebtoken | JWT generation / verification |
| Zod | Body, path-param and query validation (custom `validate` middleware) |

## 🏗️ Architecture

Feature-based modules with a strict layered flow:

```
route → controller → service → repository → PostgreSQL
```

| Layer | Responsibility |
| :-- | :-- |
| **route** | URL + HTTP method, attaches middleware (auth, role, validation) |
| **controller** | Reads the request, calls the service, sends the response |
| **service** | Business rules (seat checks, ownership, status rules, transactions) |
| **repository** | The **only** layer that runs SQL – always with `$1, $2, …` parameters |

### Folder structure

```text
├── README.md
├── schema.sql
├── package.json
├── tsconfig.json
├── .env.example
├── tests/
│   └── smoke.test.mjs            # end-to-end check of all 10 endpoints
└── src/
    ├── app.ts
    ├── server.ts
    ├── config/
    │   ├── db.ts                 # pg Pool + withTransaction helper
    │   └── env.ts                # environment variables
    ├── middleware/
    │   ├── auth.middleware.ts    # authenticate (JWT) + authorize (roles)
    │   ├── error.middleware.ts   # centralized error handler + 404 handler
    │   └── validate.middleware.ts
    ├── types/
    │   └── express.d.ts          # adds req.user to Express's Request type
    ├── utils/
    │   ├── AppError.ts
    │   ├── response.ts
    │   └── validation.ts         # shared Zod building blocks
    ├── scripts/
    │   └── init-db.ts            # applies schema.sql
    └── modules/
        ├── auth/     (route, controller, service, repository, validation, types)
        ├── event/    (route, controller, service, repository, validation, types)
        └── booking/  (route, controller, service, repository, validation, types)
```

## 🚀 Setup & Run Locally

**Requirements:** Node.js 22 or 24, a PostgreSQL database.

```bash
# 1. Install dependencies
npm install

# 2. Create your environment file and fill in the values
cp .env.example .env

# 3. Create the tables (either of the two)
npm run db:init
# or: psql "$DATABASE_URL" -f schema.sql

# 4. Start in development mode (auto-reload)
npm run dev

# Production build
npm run build
npm start
```

### Environment variables (`.env.example`)

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/eventhive
DATABASE_URL_POOLED=
JWT_SECRET=change_this_to_a_long_random_secret
JWT_EXPIRES_IN=7d
PORT=5000
```

`DATABASE_URL` (direct connection) is required and is used for `npm run db:init`. `DATABASE_URL_POOLED` is optional: with Neon, put the `-pooler` connection string there and the API will use it at runtime; when it is empty the API uses `DATABASE_URL`.

### Run the end-to-end smoke test

With the server running:

```bash
BASE_URL=http://localhost:5000 npm run test:smoke
```

It exercises all 10 endpoints, including error cases, seat inventory, cascade delete and a concurrent "last seat" race.

## 🗄️ Database

Full DDL (with `CHECK`, `UNIQUE`, `NOT NULL` and foreign-key constraints) is in [`schema.sql`](./schema.sql).

| Table | Key rules |
| :-- | :-- |
| `users` | unique email (case-insensitive), role ∈ `attendee`/`organizer`, password stored as bcrypt hash |
| `events` | `total_seats > 0`, `0 ≤ available_seats ≤ total_seats`, `price ≥ 0` (`NUMERIC(10,2)`), FK `organizer_id → users.id` |
| `bookings` | `tickets_booked > 0`, `total_price NUMERIC(20,2)`, status ∈ `confirmed`/`cancelled`, FK `event_id → events.id ON DELETE CASCADE`, FK `attendee_id → users.id` |

`updated_at` is refreshed on every update (event update, seat changes, booking cancel).

## 🔐 Authentication

- JWT payload: `{ "id": <user id>, "role": "<role>" }`
- Send the token in the `Authorization` header. Both forms are accepted:
  - `Authorization: Bearer <JWT_TOKEN>`
  - `Authorization: <JWT_TOKEN>`
- Missing / malformed / expired / invalid token → `401`. Valid token, wrong role → `403`.
- For `:id` routes the order is: validate id (`400`) → resource exists (`404`) → ownership (`403`).

## 📦 Response format

```json
{ "success": true, "message": "Operation description", "data": {} }
```

```json
{
  "success": false,
  "message": "Validation Error",
  "errors": [{ "field": "tickets_booked", "message": "Must be at least 1" }]
}
```

`NUMERIC` values (`price`, `total_price`) are returned as strings with two decimals, e.g. `"1500.00"`.
Stack traces and raw SQL errors are never exposed.

---

## 🌐 API Endpoints (10)

| # | Method | Endpoint | Access |
| :-: | :-- | :-- | :-- |
| 1 | `POST` | `/api/v1/auth/signup` | Public |
| 2 | `POST` | `/api/v1/auth/login` | Public |
| 3 | `POST` | `/api/v1/events` | Organizer |
| 4 | `GET` | `/api/v1/events?search=` | Public |
| 5 | `GET` | `/api/v1/events/:id` | Public |
| 6 | `PATCH` | `/api/v1/events/:id` | Organizer (owner) |
| 7 | `DELETE` | `/api/v1/events/:id` | Organizer (owner) |
| 8 | `POST` | `/api/v1/bookings` | Any authenticated user |
| 9 | `GET` | `/api/v1/bookings` | Any authenticated user |
| 10 | `PATCH` | `/api/v1/bookings/:id/cancel` | Any authenticated user (booking owner) |

### 1. User Registration — `POST /api/v1/auth/signup`

Request (`role` optional, defaults to `attendee`):

```json
{ "name": "Sarah Connor", "email": "sarah@eventhive.com", "password": "securePassword123", "role": "organizer" }
```

`201 Created`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer",
    "created_at": "2026-11-15T09:00:00.000Z", "updated_at": "2026-11-15T09:00:00.000Z"
  }
}
```

Errors: `400` validation · `409` email already registered

### 2. User Login — `POST /api/v1/auth/login`

```json
{ "email": "sarah@eventhive.com", "password": "securePassword123" }
```

`200 OK`:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com", "role": "organizer" }
  }
}
```

Errors: `400` validation · `401` invalid email or password (same message for both)

### 3. Create Event — `POST /api/v1/events`

Headers: `Authorization: Bearer <JWT_TOKEN>` · Organizer only. `organizer_id` is taken from the token; `available_seats = total_seats`.

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

`201 Created` → `message: "Event created successfully"`, `data` = the event (`id`, `title`, `description`, `category`, `date`, `location`, `total_seats`, `available_seats`, `price: "1500.00"`, `organizer_id`, `created_at`, `updated_at`).

Errors: `400` · `401` · `403` not an organizer

### 4. Get All Events — `GET /api/v1/events` or `GET /api/v1/events?search=TypeScript`

Public. `search` is a case-insensitive partial match (`ILIKE`) on `title` or `description`. Newest first. An empty result is `200` with `"data": []`.

`200 OK` → `message: "Events retrieved successfully"`, `data` = array of events.

### 5. Get Single Event — `GET /api/v1/events/:id`

Public. `200 OK` → `message: "Event retrieved successfully"`; the event plus an `organizer` object:

```json
"organizer": { "id": 1, "name": "Sarah Connor", "email": "sarah@eventhive.com" }
```

Errors: `400` invalid id · `404` event not found

### 6. Update Event — `PATCH /api/v1/events/:id`

Organizer who owns the event. Updatable: `title`, `description`, `category`, `date`, `location`, `total_seats`, `price` (at least one). Only the supplied fields change.

```json
{ "title": "TypeScript Masterclass", "total_seats": 60 }
```

Seat rule: when `total_seats` is sent, `available_seats = new_total_seats − confirmed tickets sold`; if that is negative → `400`. Without `total_seats`, `available_seats` is unchanged. A price change only affects future bookings.

`200 OK` → `message: "Event updated successfully"`.
Errors: `400` · `401` · `403` not the owner · `404`

### 7. Delete Event — `DELETE /api/v1/events/:id`

Organizer who owns the event. Blocked with `400` if the event has any `confirmed` booking; otherwise deleted (cancelled bookings are removed by cascade).

```json
{ "success": true, "message": "Event deleted successfully", "data": null }
```

Errors: `400` has confirmed bookings · `401` · `403` · `404`

### 8. Book Tickets — `POST /api/v1/bookings`

```json
{ "event_id": 1, "tickets_booked": 2 }
```

Rules, in order: event exists (`404`) → caller is not the event's organizer (`403`) → event date not passed (`400`) → `available_seats >= tickets_booked` (`400`) → `total_price = price × tickets_booked` → seats decremented and booking saved as `confirmed` (one transaction, event row locked).

`201 Created`:

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1, "event_id": 1, "attendee_id": 2, "tickets_booked": 2,
    "total_price": "3000.00", "status": "confirmed",
    "created_at": "2026-11-15T11:15:00.000Z", "updated_at": "2026-11-15T11:15:00.000Z"
  }
}
```

### 9. Get My Bookings — `GET /api/v1/bookings`

Returns only the caller's bookings, newest first, each with a nested `event` (`id`, `title`, `date`, `location`). An empty list is `200` with `"data": []`.

### 10. Cancel Booking — `PATCH /api/v1/bookings/:id/cancel`

Rules, in order: booking exists (`404`) → belongs to the caller (`403`) → not already cancelled (`409`) → event has not started (`400`) → status set to `cancelled` and `tickets_booked` returned to the event's `available_seats`.

`200 OK` → `message: "Booking cancelled successfully"`, `data` = the booking with `status: "cancelled"`.

---

## ☁️ Deployment

1. **Database** – create a free PostgreSQL database on **NeonDB** (or Supabase / Aiven) and run `schema.sql` on it (`psql "<connection-string>" -f schema.sql`).
2. **Backend (Render)** – New → Web Service → connect the GitHub repo:
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Environment: `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN` (`PORT` is set by Render)
3. Open the live URL in an incognito window and call `GET /api/v1/events` to confirm it works.

## 🎤 Technical Interview Video

📹 **Links:**

| Interview | Topic | Video Link |
|---|---|---|
| Interview Video 1 | SQL Injection & Parameterized Queries | [https://drive.google.com/file/d/1qpD8q7LDusC6fJGhVn_ib_SHM-j3rS96/view?usp=sharing](https://drive.google.com/file/d/1qpD8q7LDusC6fJGhVn_ib_SHM-j3rS96/view?usp=sharing) |
| Interview Video 2 | Database Connection Pooling | [https://drive.google.com/file/d/1szAbtD22sOx0qwvaqmajRX2iBLmyBObs/view?usp=sharing](https://drive.google.com/file/d/1szAbtD22sOx0qwvaqmajRX2iBLmyBObs/view?usp=sharing) |

## 📄 License

ISC
