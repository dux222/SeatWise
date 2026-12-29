import http from 'k6/http'
import { check, sleep } from 'k6'
import { Counter } from 'k6/metrics'

// All virtual users race for the same seat. Exactly one hold should win.
// Run against a fresh demo event before the chosen seat is booked or held.
export const options = {
  scenarios: { seat_race: { executor: 'per-vu-iterations', vus: 20, iterations: 1, maxDuration: '45s' } },
}
http.setResponseCallback(http.expectedStatuses(200, 409))
const BASE = __ENV.BASE_URL || 'http://localhost:8080'
const successes = new Counter('seat_hold_successes')
const conflicts = new Counter('seat_hold_conflicts')

export default function () {
  const login = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email: 'demo@seatwise.dev', password: 'SeatWiseDemo@2026' }), { headers: { 'Content-Type': 'application/json' } })
  check(login, { 'demo login succeeded': r => r.status === 200 })
  if (login.status !== 200) return
  const token = login.json('token')
  const events = http.get(`${BASE}/api/v1/events`)
  if (events.status !== 200 || !events.json().length) return
  const eventId = events.json()[0].id
  const seats = http.get(`${BASE}/api/v1/events/${eventId}/seats`)
  if (seats.status !== 200) return
  const seat = seats.json().find(s => s.seatCode === (__ENV.SEAT_CODE || 'A1'))
  if (!seat || seat.status !== 'AVAILABLE') return
  const result = http.post(`${BASE}/api/v1/events/${eventId}/holds`, JSON.stringify({ seatCodes: [seat.seatCode] }), {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  if (result.status === 200) {
    successes.add(1)
    const bookingId = result.json('id')
    http.del(`${BASE}/api/v1/bookings/${bookingId}/hold`, null, { headers: { Authorization: `Bearer ${token}` } })
  } else if (result.status === 409) conflicts.add(1)
  check(result, { 'request either wins or receives a conflict': r => r.status === 200 || r.status === 409 })
  sleep(0.1)
}
