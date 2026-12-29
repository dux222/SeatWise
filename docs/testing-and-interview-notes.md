# Testing plan and interview notes

## Run basic checks

Backend tests (from `backend/`):

```bash
mvn test
```

Frontend production build (from `frontend/`):

```bash
npm ci
npm run build
```

## Manual acceptance checklist

- [ ] Register a new customer and sign out / sign back in.
- [ ] Browse events without authentication.
- [ ] Open an event and confirm that the seat map comes from the API.
- [ ] Select one seat; create a hold and check that it becomes unavailable to another session.
- [ ] Confirm the timer counts down and payment success changes the booking to `CONFIRMED` and seats to `BOOKED`.
- [ ] Create another hold and simulate payment failure; confirm the booking becomes `PAYMENT_FAILED` and seats return to `AVAILABLE`.
- [ ] Create a hold, wait for expiry or change `HOLD_DURATION_MINUTES` for a test run, then verify that the expiry sweeper releases the seats.
- [ ] Retry a payment request with the same idempotency key; verify that the original payment result is returned.
- [ ] Cancel a future confirmed booking and verify the inventory is released.
- [ ] Sign in as organizer and publish an event; verify generated seats and admin metrics.
- [ ] Confirm a customer cannot access `/api/v1/admin/summary` or create events.

## k6 contention experiment

Run `load-tests/seat-contention.js` against a fresh event with seat `A1` available:

```bash
k6 run -e BASE_URL=http://localhost:8080 -e SEAT_CODE=A1 load-tests/seat-contention.js
```

The expected behavior is one successful hold and conflict responses for competing requests. The successful request releases its hold after recording the win. Repeat only after verifying the seat is available again.

## k6 flow benchmark

```bash
k6 run -e BASE_URL=http://localhost:8080 load-tests/booking-flow.js
```

This registers unique test users, chooses available seats and exercises holds plus simulated successful payments. Run only against local/test data. Record p95 latency, request rate, failed requests and confirmed booking counts in your project report.

## Interview topics you should be able to explain

1. Why PostgreSQL is the source of truth instead of Redis.
2. How pessimistic row locks prevent two transactions from claiming the same seat.
3. Why seat codes are sorted before locking multiple rows.
4. How an expiry timestamp and a scheduled sweeper recover abandoned holds.
5. What idempotency means, what it protects against, and why real gateways also need provider-side idempotency.
6. Why payment failure and cancellation update booking plus seat state in one database transaction.
7. What the demo payment simulator deliberately does not implement.
8. How to interpret a k6 result without presenting local measurements as universal capacity claims.
