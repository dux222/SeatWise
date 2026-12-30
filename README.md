# SeatWise

**High-Concurrency Event Booking & Reservation Platform**

SeatWise is a full-stack event ticketing application built to demonstrate practical software engineering: secure authentication, event discovery, seat inventory, timed reservations, transaction-safe booking, simulated payments, idempotent payment requests, organizer tools and load-test scenarios.

> This is a portfolio/demo application. The payment flow is simulated and does not charge real money. Local credentials and secrets are development-only.

## Technology stack

- **Frontend:** React 19, TypeScript, Vite, Lucide icons, custom responsive CSS
- **Backend:** Java 21, Spring Boot 4.1.3, Spring Data JPA, Spring Security, JWT, Bean Validation
- **Data:** PostgreSQL 18, Flyway migrations, Redis 8 hold cache
- **Quality:** JUnit 5, Mockito via Spring Boot test support, k6 contention and booking-flow scripts
- **Delivery:** Docker, Docker Compose, Nginx, GitHub Actions

## What the application does

### Customer
- Browse and search published events; filter by category.
- View event details and a live seat inventory map.
- Select up to eight seats and create an eight-minute hold.
- Complete a simulated payment using success or failure scenarios.
- View booking history and cancel eligible future confirmed bookings.

### Organizer
- Apply for organizer access from a customer account; an admin reviews the request.
- Publish events and edit only events owned by the signed-in organizer.
- View booking, revenue and seat-state metrics for their own events.

### Admin
- Review organizer applications and approve or reject with a reason.
- View platform-wide event, booking, revenue and seat-state metrics.
- Hide, restore or remove any event from public discovery, with every decision recorded in the audit log.

### Engineering behaviors
- Passwords are BCrypt-hashed; protected APIs use stateless JWT authentication and role checks.
- Seat requests acquire PostgreSQL pessimistic row locks in deterministic order.
- Seat state is persisted as `AVAILABLE`, `HELD` or `BOOKED`.
- Expired holds are recovered by a scheduled sweeper; Redis TTL keys are only an auxiliary cache.
- Payment calls require an idempotency key and store the result.
- Booking, payment and seat changes are committed transactionally.

## Requirements

- JDK 21
- Maven 3.9+
- Node.js 22.12+ and npm
- Docker Desktop with Docker Compose
- IntelliJ IDEA for backend, VS Code for frontend (recommended)

## Option A — Run locally with IDEs (recommended for development)

### 1. Extract and configure

Extract the ZIP to a new folder, e.g. `D:\Projects\SeatWise`. Open PowerShell in that folder:

```powershell
Copy-Item .env.example .env
```

The included `.env.example` values are for local use only. Keep `.env` out of Git.

### 2. Start PostgreSQL and Redis

```powershell
docker compose up -d postgres redis
docker compose ps
```

Wait until both services show `healthy`. The first backend start runs Flyway migrations and inserts demo accounts/events/seats.

### 3. Start the backend

Open `backend/` in IntelliJ IDEA. Set Project SDK to JDK 21, let Maven sync, then run `SeatWiseApplication.java`.

Or from PowerShell:

```powershell
$env:DEMO_DATA_ENABLED = "true"
cd backend
mvn spring-boot:run
```

Check `http://localhost:8080/api/v1/health` and `http://localhost:8080/actuator/health`.

### 4. Start the frontend

Open `frontend/` in VS Code. In its terminal:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`.

## Option B — Run the complete stack with Docker

From the project root, after creating `.env`:

```powershell
docker compose --profile app up --build -d
```

Open `http://localhost:5173`. View logs with:

```powershell
docker compose --profile app logs -f backend frontend
```

Stop the containers while preserving data:

```powershell
docker compose --profile app down
```

To permanently delete the local database and Redis volumes as well:

```powershell
docker compose --profile app down -v
```

The `-v` option deletes local SeatWise database data. Do not use it unless you intend to reset the demo.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Customer | `demo@seatwise.dev` | `SeatWiseDemo@2026` |
| Organizer | `organizer@seatwise.dev` | `SeatWiseDemo@2026` |
| Admin | `admin@seatwise.dev` | `SeatWiseAdmin@2026` |

New signups are customer accounts. A customer can apply for organizer access; after approval, sign out and back in to receive the organizer role in the session.

New registrations are assigned the `CUSTOMER` role. Demo organizer/admin accounts are seeded locally. Never use these credentials for a public deployment.

## API and documentation

- API base: `http://localhost:8080/api/v1`
- A separate frontend host can use `VITE_API_BASE_URL` (for example, `https://seatwise-api.example.com/api/v1`).
- OpenAPI 3.1 contract: [`docs/openapi.yaml`](docs/openapi.yaml)
- Human-readable endpoint guide: [`docs/api-reference.md`](docs/api-reference.md)
- Architecture and concurrency notes: [`docs/architecture.md`](docs/architecture.md)
- Render deployment steps: [`docs/deploy-render.md`](docs/deploy-render.md)

## Tests and load experiments

Backend tests:

```powershell
cd backend
mvn test
```

Frontend production build:

```powershell
cd frontend
npm install
npm run build
```

k6 seat-contention experiment (requires k6 and a published event with the selected seat available in a disposable test database):

```powershell
$eventId = "<published-event-uuid>"
k6 run -e BASE_URL=http://localhost:8080 -e EVENT_ID=$eventId -e SEAT_CODE=A1 load-tests/seat-contention.js
```

k6 end-to-end booking-flow benchmark:

```powershell
k6 run -e BASE_URL=http://localhost:8080 -e VUS=5 -e ITERATIONS=1 load-tests/booking-flow.js
```

The contention scenario expects exactly one successful hold and `VUS - 1` conflicts; it releases the winning hold during teardown. The booking-flow scenario registers unique test customers, confirms demo bookings, and cancels those bookings to release the seats. Use a disposable database and increase `VUS` and `ITERATIONS` only while the test events have enough available seats.

Run load experiments only against a disposable local/test environment. Save a real result summary, including the hardware/runtime setup, p95 latency, request rate, checks, and failures. Do not copy example numbers or claim capacity without measurements from your run.

## GitHub Actions

The workflow in `.github/workflows/ci.yml` compiles/tests the backend and performs a production frontend build on pushes and pull requests.

## Repository structure

```text
SeatWise/
├── backend/                 # Spring Boot API, domain, services, security, migrations
├── frontend/                # React + TypeScript customer and organizer UI
├── docs/                    # Architecture, OpenAPI contract, API and test notes
├── load-tests/              # k6 seat contention and booking-flow scenarios
├── .github/workflows/       # CI pipeline
├── docker-compose.yml       # PostgreSQL, Redis and optional full app stack
└── README.md
```

## Important scope limitations

- This is not a production payment integration; the payment outcome is deliberately simulated.
- No real card number, CVV or bank details are collected.
- Refund settlement, email/SMS delivery, QR ticket scanning, venue-specific seat geometry and production secrets management are outside this version.
- Redis is best-effort cache/TTL support; PostgreSQL transactions and persisted state govern inventory correctness.
- Before a public deployment, rotate all local credentials, configure HTTPS, set a long random JWT secret, restrict CORS, add rate limiting and review operational monitoring/backups.
