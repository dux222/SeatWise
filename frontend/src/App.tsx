import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Compass, CreditCard,
  LayoutDashboard, LogOut, MapPin, Menu, Minus, Plus, Search, ShieldCheck, Ticket, UserRound,
  Users, X, Zap, AlertCircle, RefreshCw, CircleHelp, Building2, BarChart3
} from 'lucide-react'
import {
  api, clearSession, getStoredUser, saveSession, type AdminSummary, type AuditEntry, type Booking, type CreateEventInput,
  type EventListing, type ManagedEvent, type OrganizerApplication, type Seat, type UpdateEventInput, type UserProfile
} from './services/api'
import './seatwise.css'
import './ui-refresh.css'

const categories = ['All events', 'Music', 'Comedy', 'Theatre', 'Conference']
type View = 'discover' | 'dashboard' | 'organizer' | 'admin'
type AuthMode = 'login' | 'register'
type ModerationAction = 'HIDE' | 'RESTORE' | 'REMOVE'
const currency = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
const dateLabel = (value: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value))
const dateParts = (value: string) => ({ day: new Intl.DateTimeFormat('en-IN', { day: '2-digit' }).format(new Date(value)), month: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(new Date(value)).toUpperCase() })

function App() {
  const [events, setEvents] = useState<EventListing[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All events')
  const [view, setView] = useState<View>('discover')
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser())
  const [apiOnline, setApiOnline] = useState(false)
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [selectedEvent, setSelectedEvent] = useState<EventListing | null>(null)
  const [seats, setSeats] = useState<Seat[]>([])
  const [selectedSeats, setSelectedSeats] = useState<string[]>([])
  const [hold, setHold] = useState<Booking | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [bookings, setBookings] = useState<Booking[]>([])
  const [summary, setSummary] = useState<AdminSummary | null>(null)
  const [ownedEvents, setOwnedEvents] = useState<EventListing[]>([])
  const [applications, setApplications] = useState<OrganizerApplication[]>([])
  const [managedEvents, setManagedEvents] = useState<ManagedEvent[]>([])
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([])
  const [organizerApplication, setOrganizerApplication] = useState<OrganizerApplication | null>(null)
  const [applicationOpen, setApplicationOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<EventListing | null>(null)
  const [moderationRequest, setModerationRequest] = useState<{ event: ManagedEvent; action: ModerationAction } | null>(null)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authError, setAuthError] = useState('')
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const isAdmin = user?.role === 'ADMIN'

  const loadEvents = useCallback(async () => {
    setLoadingEvents(true)
    try { setEvents(await api.events()); setApiOnline(true) }
    catch { setApiOnline(false); setEvents([]) }
    finally { setLoadingEvents(false) }
  }, [])

  const loadBookings = useCallback(async () => {
    if (!user) { setBookings([]); return }
    try { setBookings(await api.myBookings()) } catch (error) { showNotice('error', messageOf(error)) }
  }, [user])

  useEffect(() => { void api.health().then(() => setApiOnline(true)).catch(() => setApiOnline(false)); void loadEvents() }, [loadEvents])
  useEffect(() => { void loadBookings() }, [loadBookings])
  useEffect(() => {
    setOrganizerApplication(null)
    if (user?.role === 'CUSTOMER') void api.myOrganizerApplication().then(setOrganizerApplication).catch(() => undefined)
  }, [user])
  useEffect(() => {
    if (!hold?.expiresAt) { setSecondsLeft(0); return }
    const update = () => setSecondsLeft(Math.max(0, Math.floor((new Date(hold.expiresAt!).getTime() - Date.now()) / 1000)))
    update(); const timer = window.setInterval(update, 1000); return () => window.clearInterval(timer)
  }, [hold])
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(null), 4500); return () => window.clearTimeout(t) }, [notice])

  function showNotice(type: 'success' | 'error' | 'info', text: string) { setNotice({ type, text }) }
  function messageOf(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.' }

  const filteredEvents = useMemo(() => events.filter((event) => {
    const q = query.trim().toLowerCase()
    const matchesQuery = !q || `${event.title} ${event.category} ${event.city} ${event.venue}`.toLowerCase().includes(q)
    return matchesQuery && (category === 'All events' || event.category.toLowerCase() === category.toLowerCase())
  }), [events, query, category])

  async function openEvent(event: EventListing) {
    setSelectedEvent(event); setSelectedSeats([]); setHold(null); setSeats([]); setBusy(true)
    try { setSeats(await api.seats(event.id)) } catch (error) { showNotice('error', messageOf(error)) }
    finally { setBusy(false) }
  }

  function toggleSeat(seat: Seat) {
    if (seat.status !== 'AVAILABLE' || hold) return
    setSelectedSeats((current) => current.includes(seat.seatCode) ? current.filter((code) => code !== seat.seatCode) : current.length >= 8 ? current : [...current, seat.seatCode])
  }

  async function createHold(signedIn = false) {
    if (!selectedEvent || selectedSeats.length === 0) return
    if (!user && !signedIn) { setAuthMode('login'); setAuthOpen(true); showNotice('info', 'Sign in to reserve your selected seats.'); return }
    setBusy(true)
    try { const booking = await api.hold(selectedEvent.id, selectedSeats); setHold(booking); setSelectedSeats([]); setSeats(await api.seats(selectedEvent.id)); showNotice('success', `Seats held for ${booking.reference}. Complete checkout before the timer expires.`) }
    catch (error) { showNotice('error', messageOf(error)); setSeats(await api.seats(selectedEvent.id)) }
    finally { setBusy(false) }
  }

  async function makePayment(outcome: 'SUCCESS' | 'FAILURE') {
    if (!hold) return
    setBusy(true)
    try {
      const keyName = `seatwise:payment:${hold.id}`
      const idempotencyKey = sessionStorage.getItem(keyName) ?? crypto.randomUUID()
      sessionStorage.setItem(keyName, idempotencyKey)
      const result = await api.pay(hold.id, idempotencyKey, outcome, 'UPI')
      sessionStorage.removeItem(keyName)
      setHold(null); setSelectedEvent(null); await loadEvents(); await loadBookings()
      showNotice(result.status === 'SUCCESS' ? 'success' : 'error', result.message)
      if (result.status === 'SUCCESS') setView('dashboard')
    } catch (error) { showNotice('error', messageOf(error)); if (selectedEvent) setSeats(await api.seats(selectedEvent.id).catch(() => [])) }
    finally { setBusy(false) }
  }

  async function handleAuthSubmit(data: { firstName: string; lastName: string; email: string; password: string }) {
    setBusy(true); setAuthError('')
    try {
      const response = authMode === 'login' ? await api.login(data.email, data.password) : await api.register(data.firstName, data.lastName, data.email, data.password)
      saveSession(response); setUser(response.user); setAuthOpen(false); showNotice('success', `Welcome ${response.user.firstName}. You're signed in.`)
      if (response.user.role === 'CUSTOMER') void api.myOrganizerApplication().then(setOrganizerApplication).catch(() => setOrganizerApplication(null))
      if (selectedEvent && selectedSeats.length) { setBusy(false); await createHold(true); return }
    } catch (error) { setAuthError(messageOf(error)) }
    finally { setBusy(false) }
  }

  async function signOut() { clearSession(); setUser(null); setBookings([]); setSummary(null); setOwnedEvents([]); setApplications([]); setManagedEvents([]); setAuditEntries([]); setOrganizerApplication(null); setView('discover'); showNotice('info', 'You have been signed out.') }

  async function cancelBooking(booking: Booking) {
    if (!window.confirm(`Cancel booking ${booking.reference}?`)) return
    try { await api.cancel(booking.id); await loadBookings(); await loadEvents(); showNotice('success', 'Booking cancelled. Seat inventory has been released.') }
    catch (error) { showNotice('error', messageOf(error)) }
  }

  async function openOrganizer() {
    setView('organizer')
    setSummary(null)
    try { const [nextSummary, nextEvents] = await Promise.all([api.organizerSummary(), api.organizerEvents()]); setSummary(nextSummary); setOwnedEvents(nextEvents) } catch (error) { showNotice('error', messageOf(error)) }
  }

  async function openAdmin() {
    setView('admin')
    setSummary(null)
    try {
      const [nextSummary, nextApplications, nextEvents, nextAudit] = await Promise.all([api.adminSummary(), api.adminApplications(), api.adminEvents(), api.auditLog()])
      setSummary(nextSummary); setApplications(nextApplications); setManagedEvents(nextEvents); setAuditEntries(nextAudit)
    } catch (error) { showNotice('error', messageOf(error)) }
  }

  async function createEvent(data: CreateEventInput) {
    setBusy(true)
    try { await api.createEvent(data); await loadEvents(); await openOrganizer(); showNotice('success', 'Your event has been published with generated seat inventory.') }
    catch (error) { showNotice('error', messageOf(error)); throw error }
    finally { setBusy(false) }
  }

  async function submitOrganizerApplication(data: { organizationName: string; description: string }) {
    setBusy(true)
    try { setOrganizerApplication(await api.applyToOrganize(data.organizationName, data.description)); setApplicationOpen(false); showNotice('success', 'Application submitted. An admin will review it.') }
    catch (error) { showNotice('error', messageOf(error)) }
    finally { setBusy(false) }
  }

  async function updateOwnedEvent(eventId: string, data: UpdateEventInput) {
    setBusy(true)
    try { await api.updateEvent(eventId, data); await loadEvents(); await openOrganizer(); setEditingEvent(null); showNotice('success', 'Your event details have been updated.') }
    catch (error) { showNotice('error', messageOf(error)); throw error }
    finally { setBusy(false) }
  }

  async function decideApplication(application: OrganizerApplication, decision: 'APPROVED' | 'REJECTED') {
    const note = decision === 'REJECTED' ? window.prompt('Why is this application being rejected?') : ''
    if (note === null) return
    try { await api.decideOrganizerApplication(application.id, decision, note); await openAdmin(); showNotice('success', decision === 'APPROVED' ? `${application.applicantName} is now an organizer. They need to sign in again.` : 'Application rejected with a review note.') }
    catch (error) { showNotice('error', messageOf(error)) }
  }

  function moderateManagedEvent(event: ManagedEvent, action: ModerationAction) {
    setModerationRequest({ event, action })
  }

  async function submitModeration(reason: string) {
    if (!moderationRequest) return
    const { event, action } = moderationRequest
    const pastTense = { HIDE: 'hidden', RESTORE: 'restored', REMOVE: 'removed' }[action]
    try { await api.moderateEvent(event.id, action, reason); setModerationRequest(null); await loadEvents(); await openAdmin(); showNotice('success', `Event ${pastTense} and the action was recorded.`) }
    catch (error) { showNotice('error', messageOf(error)); throw error }
  }

  const featured = events[0]
  return (
    <div className="sw-app" id="top">
      <header className="sw-header">
        <a className="sw-brand" href="#top" onClick={() => setView('discover')}><span className="sw-brand-icon"><Ticket size={19} /></span><span>seat<span>wise</span></span></a>
        <nav className={`sw-nav ${mobileMenu ? 'is-open' : ''}`}>
          <button className={view === 'discover' ? 'active' : ''} onClick={() => { setView('discover'); setMobileMenu(false) }}>Discover</button>
          {user && <button className={view === 'dashboard' ? 'active' : ''} onClick={() => { setView('dashboard'); setMobileMenu(false) }}>My bookings</button>}
          {user?.role === 'ORGANIZER' && <button className={view === 'organizer' ? 'active' : ''} onClick={() => { void openOrganizer(); setMobileMenu(false) }}>Organizer studio</button>}
          {isAdmin && <button className={view === 'admin' ? 'active' : ''} onClick={() => { void openAdmin(); setMobileMenu(false) }}>Admin console</button>}
        </nav>
        <div className="sw-header-right">
{user ? (
  <div className="sw-user-menu">
    <button
      className="sw-user-trigger"
      onClick={() => setView('dashboard')}
    >
      <span className="sw-avatar">
        {user.firstName.slice(0, 1).toUpperCase()}
      </span>
      <span>{user.firstName}</span>
    </button>
    <button
      className="sw-icon-button"
      title="Sign out"
      onClick={() => void signOut()}
    >
      <LogOut size={16} />
    </button>
  </div>
) : (
  <button
    className="sw-button sw-button-small sw-button-outline"
    onClick={() => {
      setAuthMode('login')
      setAuthOpen(true)
    }}
  >
    Sign in
  </button>
)}

        </div>
        <button className="sw-mobile-menu" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Toggle menu">{mobileMenu ? <X /> : <Menu />}</button>
      </header>

      {view === 'discover' && <main>
        <section className="sw-hero sw-wrap">
          <div className="sw-hero-copy"><div className="sw-eyebrow"><span /> LIVE EVENTS, GOOD COMPANY</div><h1>Make a night<br />of <em>it.</em></h1><p>Find a show worth leaving home for, choose your seats, and get straight to the good part.</p><div className="sw-hero-actions"><button className="sw-button sw-button-primary" onClick={() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' })}>Browse events <ArrowRight size={17} /></button><span className="sw-trust-line"><Clock3 size={15} /> Seats held for 8 minutes</span></div><div className="sw-hero-stats"><div><strong>{events.length || '—'}</strong><span>Upcoming events</span></div><div><strong>8 min</strong><span>To finish checkout</span></div><div><strong>1–8</strong><span>Seats per booking</span></div></div></div>
          <div className="sw-hero-art"><article className={`sw-feature-card ${featured?.imageUrl ? 'has-image' : ''}`} style={featured?.imageUrl ? { backgroundImage: `linear-gradient(180deg, rgba(17, 31, 33, .04) 20%, rgba(17, 31, 33, .88) 100%), url(${featured.imageUrl})` } : undefined}><div className="sw-feature-top"><span>UP NEXT</span><span>{featured?.category ?? 'LIVE EVENT'}</span></div><div className="sw-feature-content"><small>{featured ? `${dateParts(featured.eventDate).day} ${dateParts(featured.eventDate).month} · ${featured.city}` : 'YOUR NEXT NIGHT OUT'}</small><h2>{featured?.title ?? 'Find your next live event'}</h2><p><MapPin size={14} /> {featured?.venue ?? 'Discover events near you'}</p><button className="sw-feature-link" onClick={() => featured && void openEvent(featured)}>See the event <ArrowUpRight size={16} /></button></div></article></div>
        </section>
        <section className="sw-benefits sw-wrap"><div><Compass /><span><b>Discover more</b><small>Find experiences worth your time</small></span></div><div><Ticket /><span><b>Choose confidently</b><small>See your exact seat before booking</small></span></div><div><Clock3 /><span><b>Book with ease</b><small>Timed holds and clear checkout</small></span></div></section>
        <section className="sw-events sw-wrap" id="events"><div className="sw-section-head"><div><div className="sw-eyebrow"><span /> PICK YOUR NEXT PLAN</div><h2>What's on <em>soon.</em></h2><p>Browse upcoming music, comedy, theatre, and conference events.</p></div><div className="sw-live-label"><i /> {events.length} EVENTS</div></div>
          <div className="sw-discovery"><label className="sw-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, artists or places" /></label><div className="sw-category-tabs">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
          {loadingEvents ? <div className="sw-loading"><RefreshCw className="spin" /> Loading published events…</div> : filteredEvents.length ? <div className="sw-event-grid">{filteredEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} onSelect={() => void openEvent(event)} />)}</div> : <div className="sw-empty"><Ticket size={28} /><b>{apiOnline ? 'No events match your search' : 'Connect the SeatWise API to load events'}</b><span>{apiOnline ? 'Try another search or category.' : 'Start PostgreSQL, Redis and the Spring Boot backend, then refresh.'}</span><button className="sw-button sw-button-outline" onClick={() => void loadEvents()}>Refresh events</button></div>}
        </section>
        <section className="sw-organizer-banner sw-wrap"><div className="sw-organizer-icon"><Building2 size={24} /></div><div><small>FOR EVENT ORGANIZERS</small><h3>Put your next event in the spotlight.</h3><p>{user?.role === 'CUSTOMER' ? organizerApplication?.status === 'PENDING' ? 'Your application is with the admin team for review.' : organizerApplication?.status === 'APPROVED' ? 'Approved. Sign out and back in to activate your organizer workspace.' : organizerApplication?.status === 'REJECTED' ? `Application not approved: ${organizerApplication.reviewNote ?? 'You can apply again with more details.'}` : 'Apply for organizer access. An admin reviews each application.' : 'Publish events, manage your listings, and track bookings from one workspace.'}</p></div>{user?.role === 'ORGANIZER' ? <button className="sw-button sw-button-primary" onClick={() => void openOrganizer()}>Open organizer studio <ArrowRight size={16} /></button> : user?.role === 'ADMIN' ? <button className="sw-button sw-button-outline" onClick={() => void openAdmin()}>Open admin console <ArrowRight size={16} /></button> : user?.role === 'CUSTOMER' ? organizerApplication?.status === 'PENDING' ? <button className="sw-button sw-button-outline" disabled>Application pending</button> : organizerApplication?.status === 'APPROVED' ? <button className="sw-button sw-button-outline" onClick={() => void signOut()}>Sign out to activate</button> : <button className="sw-button sw-button-outline" onClick={() => setApplicationOpen(true)}>{organizerApplication?.status === 'REJECTED' ? 'Apply again' : 'Apply to organize'} <ArrowUpRight size={16} /></button> : <button className="sw-button sw-button-outline" onClick={() => { setAuthMode('register'); setAuthOpen(true) }}>Create customer account to apply <ArrowUpRight size={16} /></button>}</section>
      </main>}

      {view === 'dashboard' && <DashboardView user={user} bookings={bookings} onCancel={cancelBooking} onDiscover={() => setView('discover')} />}
      {view === 'organizer' && user?.role === 'ORGANIZER' && <OrganizerView summary={summary} events={ownedEvents} busy={busy} onCreate={createEvent} onEdit={setEditingEvent} onRefresh={openOrganizer} />}
      {view === 'admin' && isAdmin && <AdminView summary={summary} applications={applications} events={managedEvents} audit={auditEntries} onDecide={decideApplication} onModerate={moderateManagedEvent} onRefresh={openAdmin} />}

      <footer className="sw-footer sw-wrap"><a className="sw-brand" href="#top"><span className="sw-brand-icon"><Ticket size={18} /></span><span>seat<span>wise</span></span></a><span>Designed for the moments that matter.</span><span>Portfolio project · Demo payments only</span></footer>

      {selectedEvent && <EventModal event={selectedEvent} seats={seats} selectedSeats={selectedSeats} hold={hold} secondsLeft={secondsLeft} busy={busy} onClose={() => { if (hold) { void api.releaseHold(hold.id).catch(() => undefined); setHold(null) } setSelectedEvent(null) }} onToggleSeat={toggleSeat} onHold={createHold} onPay={makePayment} onRefresh={() => void api.seats(selectedEvent.id).then(setSeats)} />}
      {authOpen && <AuthModal mode={authMode} busy={busy} error={authError} onMode={setAuthMode} onClose={() => setAuthOpen(false)} onSubmit={handleAuthSubmit} />}
      {applicationOpen && user?.role === 'CUSTOMER' && <OrganizerApplicationModal busy={busy} onClose={() => setApplicationOpen(false)} onSubmit={submitOrganizerApplication} />}
      {editingEvent && user?.role === 'ORGANIZER' && <OrganizerEventEditModal event={editingEvent} busy={busy} onClose={() => setEditingEvent(null)} onSubmit={(data) => updateOwnedEvent(editingEvent.id, data)} />}
      {moderationRequest && <ModerationReasonModal event={moderationRequest.event} action={moderationRequest.action} busy={busy} onClose={() => setModerationRequest(null)} onSubmit={submitModeration} />}
      {notice && <div className={`sw-toast ${notice.type}`}><span>{notice.type === 'success' ? <Check size={17} /> : notice.type === 'error' ? <AlertCircle size={17} /> : <CircleHelp size={17} />}</span>{notice.text}<button onClick={() => setNotice(null)}><X size={15} /></button></div>}
    </div>
  )
}

function EventCard({ event, index, onSelect }: { event: EventListing; index: number; onSelect: () => void }) {
  const parts = dateParts(event.eventDate)
  return <article className={`sw-event-card theme-${index % 4}`}><button className="sw-event-image" aria-label={`View ${event.title}`} onClick={onSelect} style={event.imageUrl ? { backgroundImage: `linear-gradient(180deg,rgba(8,20,20,.05),rgba(8,20,20,.6)),url(${event.imageUrl})` } : undefined}><span className="sw-image-top"><span>{event.category}</span><span className="sw-date-chip"><b>{parts.day}</b>{parts.month}</span></span><span className="sw-image-title">{event.title}</span><span className="sw-image-bottom"><span>{event.venue}</span><ArrowUpRight size={18} /></span></button><div className="sw-event-info"><div className="sw-event-meta"><span>{event.availableSeats < 10 ? 'FEW SEATS LEFT' : 'AVAILABLE'}</span><span>{event.availableSeats} seats</span></div><h3>{event.title}</h3><p><CalendarDays size={14} /> {dateLabel(event.eventDate)}</p><p><MapPin size={14} /> {event.venue}, {event.city}</p><div className="sw-event-bottom"><div><small>FROM</small><b>{currency(event.priceFrom)}</b></div><button onClick={onSelect}>Choose seats <ArrowUpRight size={15} /></button></div></div></article>
}

function EventModal({ event, seats, selectedSeats, hold, secondsLeft, busy, onClose, onToggleSeat, onHold, onPay, onRefresh }: {
  event: EventListing; seats: Seat[]; selectedSeats: string[]; hold: Booking | null; secondsLeft: number; busy: boolean;
  onClose: () => void; onToggleSeat: (seat: Seat) => void; onHold: () => void; onPay: (outcome: 'SUCCESS' | 'FAILURE') => void; onRefresh: () => void
}) {
  const [outcome, setOutcome] = useState<'SUCCESS' | 'FAILURE'>('SUCCESS')
  const total = hold?.totalAmount ?? seats.filter((s) => selectedSeats.includes(s.seatCode)).reduce((sum, seat) => sum + seat.price, 0)
  const grouped = useMemo(() => seats.reduce<Record<string, Seat[]>>((acc, seat) => { (acc[seat.rowLabel] ??= []).push(seat); return acc }, {}), [seats])
  const fmtTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2,'0')}:${String(secondsLeft % 60).padStart(2,'0')}`
  return <div className="sw-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}><section className="sw-event-modal" role="dialog" aria-modal="true" aria-label={`${event.title} booking`}><header className="sw-modal-header"><div><small>EVENT BOOKING</small><h2>{event.title}</h2><span><CalendarDays size={13} /> {dateLabel(event.eventDate)} <i /> <MapPin size={13} /> {event.venue}, {event.city}</span></div><button className="sw-icon-button" onClick={onClose} aria-label="Close"><X /></button></header>
    <div className="sw-modal-body"><div className="sw-seating-panel"><div className="sw-stage"><span>STAGE</span></div><div className="sw-seat-legend"><span><i className="available" /> Available</span><span><i className="selected" /> Selected</span><span><i className="held" /> Held</span><span><i className="booked" /> Booked</span></div>
      {busy && seats.length === 0 ? <div className="sw-loading"><RefreshCw className="spin" /> Loading seats…</div> : <div className="sw-seat-map">{Object.entries(grouped).map(([row, rowSeats]) => <div className="sw-seat-row" key={row}><b>{row}</b><div>{rowSeats.map((seat) => <button key={seat.id} title={`${seat.seatCode} · ${currency(seat.price)} · ${seat.status.toLowerCase()}`} disabled={seat.status !== 'AVAILABLE' || !!hold} className={`sw-seat ${seat.status.toLowerCase()} ${selectedSeats.includes(seat.seatCode) ? 'selected' : ''}`} onClick={() => onToggleSeat(seat)}>{seat.seatNumber}</button>)}</div><b>{row}</b></div>)}</div>}
      <button className="sw-refresh-seats" onClick={onRefresh}><RefreshCw size={13} /> Refresh availability</button>
    </div><aside className="sw-order-panel"><div className="sw-order-heading"><span>YOUR SELECTION</span><b>{hold ? 'Reservation held' : `${selectedSeats.length} / 8 seats`}</b></div>
      {hold ? <><div className="sw-hold-timer"><Clock3 size={18} /><div><small>COMPLETE PAYMENT IN</small><b>{fmtTimer}</b></div></div><div className="sw-order-seats">{hold.seatCodes.map((code) => <span key={code}>{code}</span>)}</div><div className="sw-order-total"><span>Total payable</span><b>{currency(hold.totalAmount)}</b></div><div className="sw-demo-notice"><ShieldCheck size={16} /><span>Demo payment environment. No real money will be charged.</span></div><label className="sw-field-label">Payment simulation</label><div className="sw-payment-choice"><button className={outcome === 'SUCCESS' ? 'active' : ''} onClick={() => setOutcome('SUCCESS')}><Check size={14} /> Success</button><button className={outcome === 'FAILURE' ? 'active' : ''} onClick={() => setOutcome('FAILURE')}><X size={14} /> Failure</button></div><button className="sw-button sw-button-primary sw-full" disabled={busy || secondsLeft === 0} onClick={() => onPay(outcome)}>{busy ? 'Processing…' : outcome === 'SUCCESS' ? 'Pay & confirm booking' : 'Simulate payment failure'} <ArrowRight size={16} /></button><button className="sw-text-button" onClick={onClose}>Release and close</button></> : <>
        <p className="sw-order-hint">Choose up to eight available seats. Your selection is not reserved until you continue.</p><div className="sw-order-seats">{selectedSeats.length ? selectedSeats.map((code) => <span key={code}>{code}</span>) : <em>No seats selected</em>}</div><div className="sw-order-total"><span>Estimated total</span><b>{currency(total)}</b></div><button className="sw-button sw-button-primary sw-full" disabled={busy || selectedSeats.length === 0} onClick={onHold}>{busy ? 'Reserving…' : 'Hold selected seats'} <ArrowRight size={16} /></button><small className="sw-muted-note">Seats are held for 8 minutes after reservation.</small></>}
    </aside></div></section></div>
}

function AuthModal({ mode, busy, error, onMode, onClose, onSubmit }: { mode: AuthMode; busy: boolean; error: string; onMode: (mode: AuthMode) => void; onClose: () => void; onSubmit: (data: { firstName: string; lastName: string; email: string; password: string }) => void }) {
  const [firstName,setFirstName]=useState('');const [lastName,setLastName]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('')
  function submit(e: FormEvent) { e.preventDefault(); onSubmit({ firstName,lastName,email,password }) }
  return <div className="sw-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}><section className="sw-auth-modal" role="dialog" aria-modal="true"><button className="sw-icon-button sw-auth-close" onClick={onClose}><X /></button><div className="sw-auth-brand"><span className="sw-brand-icon"><Ticket size={18}/></span> seat<span>wise</span></div><div className="sw-eyebrow"><span/> YOUR NEXT EXPERIENCE STARTS HERE</div><h2>{mode === 'login' ? 'Welcome back.' : 'Make room for good times.'}</h2><p>{mode === 'login' ? 'Sign in to manage your bookings and reserve your seats.' : 'Create a customer account to reserve seats. You can apply to organize events after signing in.'}</p><form onSubmit={submit} className="sw-auth-form">{mode === 'register' && <div className="sw-form-two"><label>First name<input required value={firstName} onChange={(e)=>setFirstName(e.target.value)} placeholder="First name"/></label><label>Last name<input required value={lastName} onChange={(e)=>setLastName(e.target.value)} placeholder="Last name"/></label></div>}<label>Email address<input required type="email" value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input required minLength={mode==='register'?8:1} type="password" value={password} onChange={(e)=>setPassword(e.target.value)} placeholder={mode==='register'?'At least 8 characters':'Your password'}/></label>{error && <div className="sw-form-error"><AlertCircle size={15}/>{error}</div>}<button className="sw-button sw-button-primary sw-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create customer account'} <ArrowRight size={16}/></button></form><div className="sw-auth-switch">{mode === 'login' ? 'New to SeatWise?' : 'Already have an account?'} <button onClick={()=>{onMode(mode==='login'?'register':'login')}}>{mode==='login'?'Create customer account':'Sign in'}</button></div><div className="sw-demo-credentials"><b>Demo accounts</b><span>Customer: demo@seatwise.dev / SeatWiseDemo@2026</span><span>Organizer: organizer@seatwise.dev / SeatWiseDemo@2026</span><span>Admin: admin@seatwise.dev / SeatWiseAdmin@2026</span></div></section></div>
}

function OrganizerApplicationModal({ busy, onClose, onSubmit }: { busy: boolean; onClose: () => void; onSubmit: (data: { organizationName: string; description: string }) => Promise<void> }) {
  const [organizationName,setOrganizationName]=useState('');const [description,setDescription]=useState('')
  async function submit(e: FormEvent) { e.preventDefault(); await onSubmit({ organizationName, description }) }
  return <div className="sw-modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget)onClose()}}><section className="sw-auth-modal" role="dialog" aria-modal="true"><button className="sw-icon-button sw-auth-close" onClick={onClose}><X/></button><div className="sw-eyebrow"><span/> ORGANIZER APPLICATION</div><h2>Tell us what you host.</h2><p>An admin reviews organizer applications. If approved, you can publish and manage your own events.</p><form className="sw-auth-form" onSubmit={(e)=>void submit(e)}><label>Organization or event brand<input required maxLength={180} value={organizationName} onChange={(e)=>setOrganizationName(e.target.value)} placeholder="Your event brand"/></label><label>What kind of events will you organize?<textarea required maxLength={2000} value={description} onChange={(e)=>setDescription(e.target.value)} placeholder="Share your event experience and plans."/></label><button className="sw-button sw-button-primary sw-full" disabled={busy}>{busy?'Submitting…':'Submit for admin review'} <ArrowRight size={16}/></button></form></section></div>
}

function OrganizerEventEditModal({ event, busy, onClose, onSubmit }: { event: EventListing; busy: boolean; onClose: () => void; onSubmit: (data: UpdateEventInput) => Promise<void> }) {
  const localDate = (value: string) => { const date = new Date(value); return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16) }
  const [title,setTitle]=useState(event.title);const [category,setCategory]=useState(event.category);const [description,setDescription]=useState(event.description);const [venue,setVenue]=useState(event.venue);const [city,setCity]=useState(event.city);const [date,setDate]=useState(localDate(event.eventDate));const [image,setImage]=useState(event.imageUrl ?? '')
  async function submit(e: FormEvent) { e.preventDefault(); try { await onSubmit({ title,category,description,venue,city,eventDate:new Date(date).toISOString(),imageUrl:image }) } catch { /* Parent shows the API error. */ } }
  return <div className="sw-modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget)onClose()}}><section className="sw-auth-modal sw-role-modal-wide" role="dialog" aria-modal="true"><button className="sw-icon-button sw-auth-close" onClick={onClose}><X/></button><div className="sw-eyebrow"><span/> EDIT YOUR EVENT</div><h2>Update event details.</h2><form className="sw-auth-form" onSubmit={(e)=>void submit(e)}><label>Event title<input required maxLength={180} value={title} onChange={(e)=>setTitle(e.target.value)}/></label><div className="sw-form-two"><label>Category<input required value={category} onChange={(e)=>setCategory(e.target.value)}/></label><label>City<input required value={city} onChange={(e)=>setCity(e.target.value)}/></label></div><label>Description<textarea required maxLength={3000} value={description} onChange={(e)=>setDescription(e.target.value)}/></label><div className="sw-form-two"><label>Venue<input required value={venue} onChange={(e)=>setVenue(e.target.value)}/></label><label>Date and time<input required type="datetime-local" value={date} onChange={(e)=>setDate(e.target.value)}/></label></div><label>Poster image URL<input value={image} onChange={(e)=>setImage(e.target.value)}/></label><button className="sw-button sw-button-primary sw-full" disabled={busy}>{busy?'Saving…':'Save event changes'} <ArrowRight size={16}/></button></form></section></div>
}

function ModerationReasonModal({ event, action, busy, onClose, onSubmit }: { event: ManagedEvent; action: ModerationAction; busy: boolean; onClose: () => void; onSubmit: (reason: string) => Promise<void> }) {
  const [reason,setReason]=useState('')
  const copy = {
    HIDE: { title: 'Hide this event?', detail: 'It will leave public discovery and can be restored later.', button: 'Hide event' },
    RESTORE: { title: 'Restore this event?', detail: 'It will become visible in public discovery again.', button: 'Restore event' },
    REMOVE: { title: 'Remove this event?', detail: 'It will be marked cancelled and removed from public discovery. Existing booking records remain, and this action cannot be undone here.', button: 'Confirm removal' },
  }[action]
  async function submit(e: FormEvent) { e.preventDefault(); try { await onSubmit(reason.trim()) } catch { /* Parent displays the API error. */ } }
  return <div className="sw-modal-backdrop" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!busy)onClose()}}><section className="sw-auth-modal" role="dialog" aria-modal="true"><button className="sw-icon-button sw-auth-close" disabled={busy} onClick={onClose}><X/></button><div className="sw-eyebrow"><span/> EVENT MODERATION</div><h2>{copy.title}</h2><p><b>{event.title}</b> · {copy.detail}</p><form className="sw-auth-form" onSubmit={(e)=>void submit(e)}><label>Reason for this action<textarea required maxLength={1000} value={reason} onChange={(e)=>setReason(e.target.value)} placeholder="Add a clear note for the audit log."/></label><div className="sw-governance-actions"><button type="button" className="sw-button sw-button-outline" disabled={busy} onClick={onClose}>Cancel</button><button className={`sw-button ${action==='REMOVE'?'sw-button-danger':'sw-button-primary'}`} disabled={busy||!reason.trim()}>{busy?'Saving…':copy.button}</button></div></form></section></div>
}

function DashboardView({ user, bookings, onCancel, onDiscover }: { user: UserProfile | null; bookings: Booking[]; onCancel: (booking: Booking) => void; onDiscover: () => void }) {
  const confirmed=bookings.filter(b=>b.status==='CONFIRMED').length;const active=bookings.filter(b=>b.status==='PENDING_PAYMENT').length
  return <main className="sw-page sw-wrap"><div className="sw-page-heading"><div><div className="sw-eyebrow"><span/> YOUR SEATWISE</div><h1>Your moments,<br/><em>all in one place.</em></h1><p>Welcome back, {user?.firstName}. Keep track of your upcoming plans and past bookings.</p></div><button className="sw-button sw-button-primary" onClick={onDiscover}>Discover events <ArrowRight size={16}/></button></div><div className="sw-dashboard-stats"><div><span><Ticket/></span><b>{bookings.length}</b><small>Total bookings</small></div><div><span><Check/></span><b>{confirmed}</b><small>Confirmed</small></div><div><span><Clock3/></span><b>{active}</b><small>Awaiting payment</small></div></div><div className="sw-list-head"><div><h2>Booking history</h2><p>Your reservations and ticket details.</p></div></div>{bookings.length===0?<div className="sw-empty"><Ticket size={28}/><b>No bookings yet</b><span>Find an event and reserve your seats to see it here.</span><button className="sw-button sw-button-primary" onClick={onDiscover}>Explore events</button></div>:<div className="sw-booking-list">{bookings.map((booking)=> <article className="sw-booking-card" key={booking.id}><div className="sw-booking-date"><b>{dateParts(booking.eventDate).day}</b><span>{dateParts(booking.eventDate).month}</span></div><div className="sw-booking-main"><div className="sw-booking-status"><span className={`sw-status status-${booking.status.toLowerCase()}`}>{booking.status.replaceAll('_',' ')}</span><small>{booking.reference}</small></div><h3>{booking.eventTitle}</h3><p><CalendarDays size={14}/>{dateLabel(booking.eventDate)} <i/> <MapPin size={14}/>{booking.venue}, {booking.city}</p><div className="sw-booking-seats">{booking.seatCodes.map(code=><span key={code}>{code}</span>)}</div></div><div className="sw-booking-price"><small>TOTAL</small><b>{currency(booking.totalAmount)}</b>{booking.status==='CONFIRMED' && new Date(booking.eventDate)>new Date() && <button onClick={()=>onCancel(booking)}>Cancel booking</button>}</div></article>)}</div>}</main>
}

function OrganizerView({ summary, events, busy, onCreate, onEdit, onRefresh }: { summary: AdminSummary | null; events: EventListing[]; busy: boolean; onCreate: (data: CreateEventInput)=>Promise<void>; onEdit: (event: EventListing)=>void; onRefresh: ()=>void }) {
  const [title,setTitle]=useState('');const [category,setCategory]=useState('Music');const [description,setDescription]=useState('');const [venue,setVenue]=useState('');const [city,setCity]=useState('Bengaluru');const [date,setDate]=useState('');const [seatCount,setSeatCount]=useState(60);const [price,setPrice]=useState(799);const [image,setImage]=useState('')
  async function submit(e:FormEvent){e.preventDefault();try{await onCreate({title,category,description,venue,city,eventDate:new Date(date).toISOString(),imageUrl:image,seatCount,basePrice:price});setTitle('');setDescription('');setVenue('');setDate('');setImage('')}catch{/* Parent displays the API error. */}}
  return <main className="sw-page sw-wrap"><div className="sw-page-heading"><div><div className="sw-eyebrow"><span/> ORGANIZER WORKSPACE</div><h1>Run your event.<br/><em>Own the experience.</em></h1><p>Publish and update your events. Your metrics and controls only cover events you own.</p></div><button className="sw-button sw-button-outline" onClick={onRefresh}><RefreshCw size={15}/> Refresh workspace</button></div>
    <div className="sw-metric-grid">{[{label:'Published events',value:summary?.publishedEvents??'—',icon:<CalendarDays/>},{label:'Confirmed bookings',value:summary?.confirmedBookings??'—',icon:<Ticket/>},{label:'Pending payments',value:summary?.pendingBookings??'—',icon:<Clock3/>},{label:'Gross confirmed revenue',value:summary?currency(summary.grossRevenue):'—',icon:<BarChart3/>}].map(m=><div className="sw-metric-card" key={m.label}><span>{m.icon}</span><small>{m.label}</small><b>{m.value}</b></div>)}</div>
    <section className="sw-panel sw-role-panel"><div className="sw-panel-heading"><div><small>YOUR EVENTS</small><h2>Event listings</h2><p>Only events created by your organizer account appear here.</p></div><CalendarDays size={20}/></div>{events.length?<div className="sw-role-list">{events.map(event=><article className="sw-role-row" key={event.id}><div><span className={`sw-role-status status-${(event.status??'PUBLISHED').toLowerCase()}`}>{event.status??'PUBLISHED'}</span><h3>{event.title}</h3><p>{dateLabel(event.eventDate)} · {event.venue}, {event.city}</p></div><button className="sw-button sw-button-outline" disabled={event.status==='CANCELLED'} onClick={()=>onEdit(event)}>{event.status==='CANCELLED'?'Removed':'Edit details'}</button></article>)}</div>:<p className="sw-role-empty">No events yet. Publish your first event below.</p>}</section>
    <div className="sw-organizer-layout"><section className="sw-panel"><div className="sw-panel-heading"><div><small>EVENT SETUP</small><h2>Publish a new event</h2><p>SeatWise generates the initial seat inventory automatically.</p></div><Plus size={20}/></div><form className="sw-event-form" onSubmit={(e)=>void submit(e)}><label>Event title<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Afterglow Sessions"/></label><div className="sw-form-two"><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}>{['Music','Comedy','Theatre','Conference','Other'].map(x=><option key={x}>{x}</option>)}</select></label><label>City<input required value={city} onChange={e=>setCity(e.target.value)} placeholder="Bengaluru"/></label></div><label>Description<textarea required maxLength={3000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the experience…"/></label><div className="sw-form-two"><label>Venue<input required value={venue} onChange={e=>setVenue(e.target.value)} placeholder="Venue name"/></label><label>Event date & time<input required type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label></div><div className="sw-form-three"><label>Seats<input type="number" min={10} max={260} value={seatCount} onChange={e=>setSeatCount(Number(e.target.value))}/></label><label>Base price (₹)<input type="number" min={100} value={price} onChange={e=>setPrice(Number(e.target.value))}/></label><label>Poster image URL<input value={image} onChange={e=>setImage(e.target.value)} placeholder="Optional URL"/></label></div><button className="sw-button sw-button-primary" disabled={busy}>{busy?'Publishing…':'Publish event'} <ArrowRight size={16}/></button></form></section>
    <aside className="sw-panel sw-inventory-panel"><div className="sw-panel-heading"><div><small>YOUR INVENTORY</small><h2>Seat inventory</h2><p>Seat state across your events.</p></div><Users size={20}/></div>{summary?<><div className="sw-inventory-bar"><span style={{width:`${summary.bookedSeats+summary.heldSeats+summary.availableSeats?summary.bookedSeats/(summary.bookedSeats+summary.heldSeats+summary.availableSeats)*100:0}%`}}/></div><div className="sw-inventory-row"><i className="dot-available"/><span>Available</span><b>{summary.availableSeats}</b></div><div className="sw-inventory-row"><i className="dot-held"/><span>Temporarily held</span><b>{summary.heldSeats}</b></div><div className="sw-inventory-row"><i className="dot-booked"/><span>Booked</span><b>{summary.bookedSeats}</b></div><div className="sw-inventory-callout"><ShieldCheck size={17}/><span>Admins can hide or remove events that violate platform rules.</span></div></>:<div className="sw-loading"><RefreshCw className="spin"/> Loading summary…</div>}</aside></div>
  </main>
}

function AdminView({ summary, applications, events, audit, onDecide, onModerate, onRefresh }: { summary: AdminSummary | null; applications: OrganizerApplication[]; events: ManagedEvent[]; audit: AuditEntry[]; onDecide: (application: OrganizerApplication, decision: 'APPROVED' | 'REJECTED')=>void; onModerate: (event: ManagedEvent, action: 'HIDE' | 'RESTORE' | 'REMOVE')=>void; onRefresh: () => void }) {
  return <main className="sw-page sw-wrap"><div className="sw-page-heading"><div><div className="sw-eyebrow"><span/> PLATFORM ADMINISTRATION</div><h1>SeatWise,<br/><em>at a glance.</em></h1><p>Review organizer applications, moderate event listings, and inspect the platform audit trail.</p></div><button className="sw-button sw-button-outline" onClick={onRefresh}><RefreshCw size={15}/> Refresh console</button></div>
    {summary&&<div className="sw-metric-grid">{[{label:'Published events',value:summary.publishedEvents,icon:<CalendarDays/>},{label:'Confirmed bookings',value:summary.confirmedBookings,icon:<Ticket/>},{label:'Pending payments',value:summary.pendingBookings,icon:<Clock3/>},{label:'Gross confirmed revenue',value:currency(summary.grossRevenue),icon:<BarChart3/>}].map(m=><div className="sw-metric-card" key={m.label}><span>{m.icon}</span><small>{m.label}</small><b>{m.value}</b></div>)}</div>}
    <section className="sw-panel sw-role-panel"><div className="sw-panel-heading"><div><small>ORGANIZER ACCESS</small><h2>Applications awaiting review</h2><p>Approving changes the applicant role. They must sign in again to activate it.</p></div><Users size={20}/></div>{applications.length?<div className="sw-role-list">{applications.map(application=><article className="sw-governance-card" key={application.id}><div className="sw-governance-heading"><div><span className="sw-role-status status-pending">PENDING</span><h3>{application.organizationName}</h3><p>{application.applicantName} · {application.applicantEmail}</p></div><small>{dateLabel(application.submittedAt)}</small></div><p className="sw-governance-description">{application.description}</p><div className="sw-governance-actions"><button className="sw-button sw-button-primary" onClick={()=>onDecide(application,'APPROVED')}>Approve organizer</button><button className="sw-button sw-button-outline" onClick={()=>onDecide(application,'REJECTED')}>Reject with reason</button></div></article>)}</div>:<p className="sw-role-empty">No organizer applications are waiting for review.</p>}</section>
    <section className="sw-panel sw-role-panel"><div className="sw-panel-heading"><div><small>PLATFORM-WIDE</small><h2>Event moderation</h2><p>Hide a listing, restore a hidden one, or remove it from public discovery. Each action needs a reason and is logged.</p></div><ShieldCheck size={20}/></div>{events.length?<div className="sw-role-list">{events.map(event=><article className="sw-role-row" key={event.id}><div><span className={`sw-role-status status-${event.status.toLowerCase()}`}>{event.status}</span><h3>{event.title}</h3><p>{event.organizerName} · {event.organizerEmail} · {event.city} · {dateLabel(event.eventDate)}</p>{event.moderationNote&&<small className="sw-moderation-note">Last admin note: {event.moderationNote}</small>}</div><div className="sw-governance-actions">{event.status==='PUBLISHED'&&<button className="sw-button sw-button-outline" onClick={()=>onModerate(event,'HIDE')}>Hide</button>}{event.status==='DRAFT'&&<button className="sw-button sw-button-outline" onClick={()=>onModerate(event,'RESTORE')}>Restore</button>}{event.status!=='CANCELLED'&&<button className="sw-button sw-button-danger" onClick={()=>onModerate(event,'REMOVE')}>Remove</button>}</div></article>)}</div>:<p className="sw-role-empty">No events are available for moderation.</p>}</section>
    <section className="sw-panel sw-role-panel"><div className="sw-panel-heading"><div><small>ACCOUNTABILITY</small><h2>Recent admin actions</h2><p>Approvals and event decisions appear here with actor and reason.</p></div><Clock3 size={20}/></div>{audit.length?<div className="sw-role-list">{audit.map(entry=><article className="sw-audit-row" key={entry.id}><div><b>{entry.action.replaceAll('_',' ')}</b><span>{entry.actorName} · {entry.targetType} · {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : ''}</span>{entry.reason&&<p>{entry.reason}</p>}</div></article>)}</div>:<p className="sw-role-empty">No admin actions have been recorded yet.</p>}</section>
  </main>
}

export default App
