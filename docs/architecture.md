# SeatWise system architecture

## Overview

SeatWise is a modular monolith. A single Spring Boot deployment owns authentication, event catalog, inventory, reservations, payments and organizer metrics. Modules are separated by package and responsibility; they are not split into network services without a measured reason.

```mermaid
flowchart TB
  Browser[React + TypeScript] -->|REST + JWT| API[Spring Boot API]
  API --> AUTH[Auth / Roles]
  API --> EVENTS[Event Catalog]
  API --> BOOK[Reservation / Booking]
  API --> PAY[Payment Simulator]
  API --> ADMIN[Organizer Metrics]
  AUTH --> PG[(PostgreSQL)]
  EVENTS --> PG
  BOOK --> PG
  PAY --> PG
  ADMIN --> PG
  BOOK -. short-lived hold cache .-> REDIS[(Redis)]
```

## Data ownership

- PostgreSQL is the durable source of truth for users, events, seat states, bookings and payment outcomes.
- Redis stores short-lived seat-hold hints with a TTL. Redis is not authoritative: losing a Redis key must not make an occupied seat available, and a Redis outage must not bypass PostgreSQL inventory checks.
- Seat availability is derived from `seat_inventory.status`. `AVAILABLE`, `HELD` and `BOOKED` are explicit states.

## Concurrency strategy

1. A hold request validates and sorts seat codes to make lock ordering deterministic.
2. The service starts a database transaction and obtains pessimistic row locks for all requested `(event_id, seat_code)` inventory rows.
3. Expired holds are treated as available only after checking the persisted expiry timestamp.
4. Only `AVAILABLE` rows may transition to `HELD`. The transaction writes a pending booking, booking-seat rows, owner, active booking ID and expiry timestamp together.
5. Payment and cancellation lock the booking first and then its seat rows. The expiry sweep follows the same order. This consistent lock order reduces deadlock risk.
6. Payment success transitions held seats to `BOOKED`; payment failure, cancellation or expiry releases seats. Database state changes happen in one transaction.
7. Redis receives TTL entries as a cache/coordination aid, but no final booking decision trusts Redis alone.

## Booking state machine

```mermaid
stateDiagram-v2
  [*] --> PENDING_PAYMENT: create seat hold
  PENDING_PAYMENT --> CONFIRMED: simulated payment success
  PENDING_PAYMENT --> PAYMENT_FAILED: simulated payment failure
  PENDING_PAYMENT --> EXPIRED: hold timeout / explicit release
  CONFIRMED --> CANCELLED: owner cancels future event
```

Terminal states cannot be paid again. A new attempt must create a fresh hold. Payment calls require an idempotency key; persisted payments make sequential retries return the previously recorded result.

## Security

- Passwords are stored as BCrypt hashes.
- Stateless JWT authentication is used for the API.
- Registration creates a `CUSTOMER`; organizer/admin accounts are seeded only for local demonstration.
- Event reads are public. Booking actions require authentication. Event creation and organizer metrics require `ORGANIZER` or `ADMIN`.
- The local JWT secret and demo passwords are for development only. Replace them before public deployment; do not commit `.env`.

## Known scope boundaries

- Payment is a deterministic simulator. It does not connect to a payment provider, collect card data or move money.
- Seat layouts are generated rectangular rows for the demo. Venue-specific geometry and accessible-seat rules are future enhancements.
- Cancellation releases inventory but does not model real refunds or provider settlement.
- Redis is used as a best-effort TTL cache; durable expiry is enforced by PostgreSQL timestamps and the scheduled sweeper.
- This portfolio build includes practical unit tests and k6 scripts. Run the load scripts against a dedicated local database; do not infer production capacity from a laptop benchmark.
