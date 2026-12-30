export type UserRole = 'CUSTOMER' | 'ORGANIZER' | 'ADMIN'
export interface UserProfile { id: string; firstName: string; lastName: string; email: string; role: UserRole }
export interface AuthResponse { token: string; user: UserProfile }
export interface EventListing {
  id: string; title: string; category: string; description: string; venue: string; city: string;
  eventDate: string; imageUrl: string | null; priceFrom: number; availableSeats: number; organizerName: string; status?: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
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
export interface UpdateEventInput { title: string; category: string; description: string; venue: string; city: string; eventDate: string; imageUrl: string }
export interface OrganizerApplication { id: string; applicantId: string; applicantName: string; applicantEmail: string; organizationName: string; description: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; submittedAt: string; reviewedAt: string | null; reviewNote: string | null }
export interface ManagedEvent { id: string; title: string; category: string; city: string; eventDate: string; status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'; organizerName: string; organizerEmail: string; moderationNote: string | null; createdAt: string }
export interface AuditEntry { id: string; actorName: string; action: string; targetType: string; targetId: string; reason: string | null; createdAt: string }

const TOKEN_KEY = 'seatwise_token'
const USER_KEY = 'seatwise_user'
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, '')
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
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try { payload = JSON.parse(text) as unknown } catch { payload = text }
  }
  if (!response.ok) {
    const message = typeof payload === 'object' && payload !== null && 'message' in payload
      ? String((payload as { message: unknown }).message)
      : typeof payload === 'string' && payload.trim() ? payload : `Request failed (${response.status})`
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
  organizerSummary: () => request<AdminSummary>('/organizer/summary'),
  createEvent: (data: CreateEventInput) => request<EventListing>('/organizer/events', { method: 'POST', body: JSON.stringify(data) }),
  organizerEvents: () => request<EventListing[]>('/organizer/events'),
  updateEvent: (id: string, data: UpdateEventInput) => request<EventListing>(`/organizer/events/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  myOrganizerApplication: () => request<OrganizerApplication | null>('/organizer-applications/mine'),
  applyToOrganize: (organizationName: string, description: string) => request<OrganizerApplication>('/organizer-applications', { method: 'POST', body: JSON.stringify({ organizationName, description }) }),
  adminApplications: () => request<OrganizerApplication[]>('/admin/applications'),
  decideOrganizerApplication: (id: string, decision: 'APPROVED' | 'REJECTED', note: string) => request<OrganizerApplication>(`/admin/applications/${id}/decision`, { method: 'POST', body: JSON.stringify({ decision, note }) }),
  adminEvents: () => request<ManagedEvent[]>('/admin/events'),
  moderateEvent: (id: string, action: 'HIDE' | 'RESTORE' | 'REMOVE', reason: string) => request<ManagedEvent>(`/admin/events/${id}/moderation`, { method: 'POST', body: JSON.stringify({ action, reason }) }),
  auditLog: () => request<AuditEntry[]>('/admin/audit'),
}
