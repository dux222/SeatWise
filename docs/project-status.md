# SeatWise v1.0 project contents

This ZIP is intended to be the consolidated application package, not a foundation-only starter.

Included functional areas:
- Customer registration, login and JWT-based identity.
- Public event catalog and event-specific seat inventory.
- Multi-seat timed holds, PostgreSQL pessimistic row locking and expiry handling.
- Simulated success/failure payments with persisted idempotency keys.
- Customer booking history and future booking cancellation.
- Organizer/admin metrics and event publishing with generated inventory.
- React customer flow and organizer workspace.
- Flyway schema, Dockerfiles, Docker Compose, CI workflow, OpenAPI contract and k6 scripts.

Environment execution checklist for the developer:
- Run `mvn test` from `backend/`.
- Run `npm install` then `npm run build` from `frontend/`.
- Start Postgres and Redis, then boot backend and frontend.
- Complete the manual acceptance checklist in `testing-and-interview-notes.md`.
- Run k6 experiments, capture actual results and add those measured values to a project report.

The current authoring environment did not have Maven or Docker installed. The source and configuration are packaged, but the full Spring Boot + PostgreSQL + Redis runtime has not been started here.
