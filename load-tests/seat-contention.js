import http from 'k6/http'
import { check } from 'k6'
import { Counter } from 'k6/metrics'

// All virtual users request the same seat. The winning hold remains active
// until teardown, so another iteration cannot win after an early release.
// This script creates no bookings and releases the winning hold after the run.
const VUS = Number(__ENV.VUS || 20)
export const options = {
  scenarios: { seat_race: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '90s' } },
  thresholds: {
    checks: ['rate==1'],
    seat_hold_successes: ['count==1'],
    seat_hold_conflicts: [`count==${VUS - 1}`],
  },
}
http.setResponseCallback(http.expectedStatuses(200, 409))
const BASE = __ENV.BASE_URL || 'http://localhost:8080'
const successes = new Counter('seat_hold_successes')
const conflicts = new Counter('seat_hold_conflicts')

export function setup() {
  const login = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email: 'demo@seatwise.dev', password: 'SeatWiseDemo@2026' }), { headers: { 'Content-Type': 'application/json' } })
  if (!check(login, { 'demo login succeeded': r => r.status === 200 })) throw new Error('Demo login failed')
  const token = login.json('token')
  const eventId = __ENV.EVENT_ID
  if (!eventId) throw new Error('Set EVENT_ID to a published event in the disposable test database')
  const seatCode = __ENV.SEAT_CODE || 'A1'
  const seats = http.get(`${BASE}/api/v1/events/${eventId}/seats`)
  if (!check(seats, { 'seat inventory loaded': r => r.status === 200 })) throw new Error('Could not read seat inventory')
  const seat = seats.json().find(s => s.seatCode === seatCode)
  if (!seat) throw new Error(`Seat ${seatCode} does not exist for event ${eventId}`)
  if (seat.status !== 'AVAILABLE') throw new Error(`Seat ${seatCode} must be AVAILABLE before the race`)
  return { token, eventId, seatCode }
}

export default function ({ token, eventId, seatCode }) {
  const result = http.post(`${BASE}/api/v1/events/${eventId}/holds`, JSON.stringify({ seatCodes: [seatCode] }), {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  if (result.status === 200) {
    successes.add(1)
  } else if (result.status === 409) conflicts.add(1)
  check(result, { 'request either wins or receives a conflict': r => r.status === 200 || r.status === 409 })
}

export function teardown(data) {
  // All virtual users share the demo account in this isolated test database.
  const bookings = http.get(`${BASE}/api/v1/bookings/mine`, { headers: { Authorization: `Bearer ${data.token}` } })
  if (bookings.status !== 200) return
  for (const booking of bookings.json()) {
    if (booking.status === 'PENDING_PAYMENT' && booking.eventId === data.eventId && booking.seatCodes.includes(data.seatCode)) {
      http.del(`${BASE}/api/v1/bookings/${booking.id}/hold`, null, { headers: { Authorization: `Bearer ${data.token}` } })
    }
  }
}
