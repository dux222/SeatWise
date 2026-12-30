import http from 'k6/http'
import { check } from 'k6'
import { Counter } from 'k6/metrics'
const confirmed = new Counter('seatwise_confirmed_bookings')
const VUS = Number(__ENV.VUS || 5)
const ITERATIONS = Number(__ENV.ITERATIONS || 1)
export const options = {
  scenarios: { booking_flow: { executor: 'per-vu-iterations', vus: VUS, iterations: ITERATIONS, maxDuration: '180s' } },
  thresholds: { checks: ['rate==1'], http_req_failed: ['rate==0'], seatwise_confirmed_bookings: [`count==${VUS * ITERATIONS}`] },
}
const BASE = __ENV.BASE_URL || 'http://localhost:8080'
export default function () {
  const suffix = `${__VU}-${__ITER}-${Date.now()}`
  const registration = http.post(`${BASE}/api/v1/auth/register`, JSON.stringify({ firstName: 'Load', lastName: `Tester${suffix}`, email: `load-${suffix}@example.test`, password: 'LoadTestPassword123' }), { headers: { 'Content-Type': 'application/json' } })
  if (!check(registration, { 'register succeeds': r => r.status === 200 })) return
  const token = registration.json('token')
  const events = http.get(`${BASE}/api/v1/events`)
  if (events.status !== 200 || !events.json().length) return
  const eventId = events.json()[__VU % events.json().length].id
  const inventory = http.get(`${BASE}/api/v1/events/${eventId}/seats`)
  if (inventory.status !== 200) return
  const available = inventory.json().filter(s => s.status === 'AVAILABLE')
  if (!available.length) return
  const seat = available[(__VU + __ITER) % available.length]
  const auth = { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } }
  const hold = http.post(`${BASE}/api/v1/events/${eventId}/holds`, JSON.stringify({ seatCodes: [seat.seatCode] }), auth)
  if (hold.status !== 200) return
  const bookingId = hold.json('id')
  const payment = http.post(`${BASE}/api/v1/bookings/${bookingId}/payment`, JSON.stringify({ outcome: 'SUCCESS', method: 'UPI' }), { headers: { ...auth.headers, 'Idempotency-Key': `k6-${suffix}` } })
  if (check(payment, { 'payment confirms booking': r => r.status === 200 && r.json('status') === 'SUCCESS' })) {
    confirmed.add(1)
    const cancellation = http.post(`${BASE}/api/v1/bookings/${bookingId}/cancel`, null, { headers: auth.headers })
    check(cancellation, { 'load-test booking is cancelled and its seat is released': r => r.status === 200 })
  }
}
