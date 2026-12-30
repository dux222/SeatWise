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

Payment body: `{ "outcome": "SUCCESS", "method": "UPI" }`. `outcome` can be `SUCCESS` or `FAILURE`; `method` can be `UPI`, `CARD` or `NETBANKING`. Retrying the same booking with the same key and same details returns the stored result. Reusing a key for a different booking or different details returns `409 Conflict`. This is a simulator only and does not process money.

## Organizer applications

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/organizer-applications/mine` | Customer | Read the current account's application state |
| POST | `/organizer-applications` | Customer | Apply or resubmit after rejection |

Application body: `{ "organizationName": "Northside Events", "description": "Community music events." }`. New applications enter `PENDING`. An admin approval changes the account role to `ORGANIZER`; sign out and back in to refresh the JWT role.

## Organizer workspace

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/organizer/summary` | Organizer | Metrics scoped to events owned by the current organizer |
| GET | `/organizer/events` | Organizer | List events owned by the current organizer |
| POST | `/organizer/events` | Organizer | Publish an event and generate initial seat inventory |
| PUT | `/organizer/events/{eventId}` | Owning organizer | Edit event details without changing its seat inventory |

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

## Admin console

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/admin/summary` | Admin | Platform-wide event, booking, revenue and inventory metrics |
| GET | `/admin/applications` | Admin | List organizer applications awaiting review |
| POST | `/admin/applications/{applicationId}/decision` | Admin | Approve or reject with an optional/required note |
| GET | `/admin/events` | Admin | List events across all organizers and statuses |
| POST | `/admin/events/{eventId}/moderation` | Admin | Hide, restore or remove a listing with a reason |
| GET | `/admin/audit` | Admin | Read the most recent 50 admin actions |

Application decision body: `{ "decision": "APPROVED", "note": "" }` or `{ "decision": "REJECTED", "note": "Please add more event history." }`. Moderation body: `{ "action": "HIDE", "reason": "Needs a policy review." }`. `HIDE` moves a listing to draft, `RESTORE` republishes a hidden listing, and `REMOVE` marks it cancelled while preserving its records and bookings.

## Error format

Errors return a JSON object containing `timestamp`, `status`, `error` and `message`. Typical status codes are `400` for validation, `401` for missing/invalid authentication, `403` for insufficient role, `404` for missing resources and `409` for inventory or state conflicts.
