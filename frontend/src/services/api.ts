export type UserRole = 'CUSTOMER' | 'ORGANIZER' | 'ADMIN'
export interface UserProfile { id: string; firstName: string; lastName: string; email: string; role: UserRole }
export interface AuthResponse { token: string; user: UserProfile }
export interface EventListing {
  id: string; title: string; category: string; description: string; venue: string; city: string;
  eventDate: string; imageUrl: string | null; priceFrom: number; availableSeats: number; organizerName: string
}
export interface Seat { id: string; seatCode: string; sectionName: string; rowLabel: string; seatNumber: number; price: number; status: 'AVAILABLE' | 'HELD' | 'BOOKED' }
export interface Booking {
  id: string; reference: string; status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PAYMENT_FAILED' | 'EXPIRED' | 'CANCELLED';
  totalAmount: number; expiresAt: string | null; createdAt: string; eventId: string; eventTitle: string;
  venue: string; city: string; eventDate: string; seatCodes: string[]
}
export interface PaymentResponse { status: string; message: string; providerReference: string | null; booking: Booking }
export interface AdminSummary { publishedEvents: number; confirmedBookings: number; pendingBookings: number; grossRevenue: number; availableSeats: number; heldSeats: number; bookedSeats: number }
export interface CreateEventInput { title: string; category: string; description: string; venue: string; city: string; eventDate: string; imageUrl: string; seatCount: number; basePrice: number }
export interface UpdateEventInput {
  title: string
  category: string
  description: string
  venue: string
  city: string
  eventDate: string
  imageUrl: string
}

const TOKEN_KEY = 'seatwise_token'
const USER_KEY = 'seatwise_user'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const getStoredUser = (): UserProfile | null => {
  try { const raw = localStorage.getItem(USER_KEY); return raw ? JSON.parse(raw) as UserProfile : null } catch { return null }
}
export function saveSession(auth: AuthResponse) { localStorage.setItem(TOKEN_KEY, auth.token); localStorage.setItem(USER_KEY, JSON.stringify(auth.user)) }
export function clearSession() { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY) }

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); this.name = 'ApiError' } }

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body) headers.set('Content-Type', 'application/json')
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(`/api/v1${path}`, { ...options, headers })
  const text = await response.text()
  const payload: unknown = text ? JSON.parse(text) as unknown : null
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'message' in payload
      ? String((payload as { message: unknown }).message) : `Request failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return payload as T
}

export const api = {
  health: () => request<{ application: string; status: string; message: string }>('/health'),
  events: () => request<EventListing[]>('/events'),
  event: (id: string) => request<EventListing>(`/events/${id}`),
  seats: (eventId: string) => request<Seat[]>(`/events/${eventId}/seats`),
  login: (email: string, password: string) => request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (firstName: string, lastName: string, email: string, password: string) => request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify({ firstName, lastName, email, password }) }),
  hold: (eventId: string, seatCodes: string[]) => request<Booking>(`/events/${eventId}/holds`, { method: 'POST', body: JSON.stringify({ seatCodes }) }),
  pay: (bookingId: string, idempotencyKey: string, outcome: 'SUCCESS' | 'FAILURE', method = 'UPI') => request<PaymentResponse>(`/bookings/${bookingId}/payment`, { method: 'POST', headers: { 'Idempotency-Key': idempotencyKey }, body: JSON.stringify({ outcome, method }) }),
  myBookings: () => request<Booking[]>('/bookings/mine'),
  cancel: (bookingId: string) => request<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST' }),
  releaseHold: (bookingId: string) => request<Booking>(`/bookings/${bookingId}/hold`, { method: 'DELETE' }),
  adminSummary: () => request<AdminSummary>('/admin/summary'),
  createEvent: (data: CreateEventInput) => request<EventListing>('/admin/events', { method: 'POST', body: JSON.stringify(data) }),
    myEvents: () => request<EventListing[]>('/admin/events/mine'),

  updateEvent: (eventId: string, data: UpdateEventInput) =>
    request<EventListing>(`/admin/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
}
