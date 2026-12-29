# SeatWise API reference

Base URL: `http://localhost:8080/api/v1`

Protected endpoints require `Authorization: Bearer <token>`. Payment requests also require a unique `Idempotency-Key` header.

## Authentication

| Method | Path | Access | Body |
|---|---|---|---|
| POST | `/auth/register` | Public | `{ "firstName": "Asha", "lastName": "Rao", "email": "asha@example.com", "password": "AtLeast8Chars" }` |
| POST | `/auth/login` | Public | `{ "email": "demo@seatwise.dev", "password": "SeatWiseDemo@2026" }` |

Both return `{ token, user: { id, firstName, lastName, email, role } }`.

## Events and seat map

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/events` | Public | List published events, starting price and available seat count |
| GET | `/events/{eventId}` | Public | Event details |
| GET | `/events/{eventId}/seats` | Public | Seat inventory and state |

## Reservations and bookings

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/events/{eventId}/holds` | Signed in | Hold 1–8 seat codes for eight minutes by default |
| GET | `/bookings/mine` | Signed in | Booking history for the current user |
| POST | `/bookings/{bookingId}/payment` | Booking owner | Simulated payment; header `Idempotency-Key: <unique-key>` |
| DELETE | `/bookings/{bookingId}/hold` | Booking owner | Release a pending hold |
| POST | `/bookings/{bookingId}/cancel` | Booking owner | Cancel a future confirmed booking and release seats |

Payment body: `{ "outcome": "SUCCESS", "method": "UPI" }`. `outcome` can be `SUCCESS` or `FAILURE`; `method` can be `UPI`, `CARD` or `NETBANKING`. This is a simulator only and does not process money.

## Organizer / admin

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/summary` | Organizer or admin | Event, booking, revenue and seat-state metrics |
| POST | `/admin/events` | Organizer or admin | Publish an event and generate initial seat inventory |

Create event body:

```json
{
  "title": "City Lights Live",
  "category": "Music",
  "description": "An evening of live music.",
  "venue": "The Forum Hall",
  "city": "Bengaluru",
  "eventDate": "2027-04-20T13:30:00Z",
  "imageUrl": "https://example.com/poster.jpg",
  "seatCount": 60,
  "basePrice": 799
}
```

The event must be at least one hour in the future. The initial generated layout uses ten seats per row and three price tiers.

## Error format

Errors return a JSON object containing `timestamp`, `status`, `error` and `message`. Typical status codes are `400` for validation, `401` for missing/invalid authentication, `403` for insufficient role, `404` for missing resources and `409` for inventory or state conflicts.
