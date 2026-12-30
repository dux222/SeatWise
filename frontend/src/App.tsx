import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Compass, CreditCard,
  LayoutDashboard, LogOut, MapPin, Menu, Minus, Plus, Search, ShieldCheck, Ticket, UserRound,
  Users, X, Zap, AlertCircle, RefreshCw, CircleHelp, Building2, BarChart3
} from 'lucide-react'
import {
  api, clearSession, getStoredUser, saveSession, type AdminSummary, type Booking, type CreateEventInput,
  type EventListing, type Seat, type UpdateEventInput, type UserProfile
} from './services/api'
import './seatwise.css'

const categories = ['All events', 'Music', 'Comedy', 'Theatre', 'Conference']
type View = 'discover' | 'dashboard' | 'organizer'
type AuthMode = 'login' | 'register'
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
  const [organizerEvents, setOrganizerEvents] = useState<EventListing[]>([])
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authError, setAuthError] = useState('')
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)
  const canManage = user?.role === 'ADMIN' || user?.role === 'ORGANIZER'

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
      const result = await api.pay(hold.id, crypto.randomUUID(), outcome, 'UPI')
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
      if (selectedEvent && selectedSeats.length) { setBusy(false); await createHold(true); return }
    } catch (error) { setAuthError(messageOf(error)) }
    finally { setBusy(false) }
  }

  async function signOut() { clearSession(); setUser(null); setBookings([]); setSummary(null); setView('discover'); showNotice('info', 'You have been signed out.') }

  async function cancelBooking(booking: Booking) {
    if (!window.confirm(`Cancel booking ${booking.reference}?`)) return
    try { await api.cancel(booking.id); await loadBookings(); await loadEvents(); showNotice('success', 'Booking cancelled. Seat inventory has been released.') }
    catch (error) { showNotice('error', messageOf(error)) }
  }

  async function openOrganizer() {
    setView('organizer')
    try {
      const [dashboard, myEvents] = await Promise.all([
        api.adminSummary(),
        api.myEvents()
      ])
      setSummary(dashboard)
      setOrganizerEvents(myEvents)
    } catch (error) {
      showNotice('error', messageOf(error))
    }
  }

  async function createEvent(data: CreateEventInput) {
    setBusy(true)
    try { await api.createEvent(data); await loadEvents(); setSummary(await api.adminSummary()); showNotice('success', 'Your event has been published with generated seat inventory.') }
    catch (error) { showNotice('error', messageOf(error)); throw error }
    finally { setBusy(false) }
  }

  async function updateEvent(eventId: string, data: UpdateEventInput) {
    setBusy(true)
    try {
      await api.updateEvent(eventId, data)
      await loadEvents()
      const [dashboard, myEvents] = await Promise.all([
        api.adminSummary(),
        api.myEvents()
      ])
      setSummary(dashboard)
      setOrganizerEvents(myEvents)
      showNotice('success', 'Event updated successfully.')
    } catch (error) {
      showNotice('error', messageOf(error))
      throw error
    } finally {
      setBusy(false)
    }
  }

  const featured = events[0]
  return (
    <div className="sw-app" id="top">
      <div className="sw-glow sw-glow-a" /><div className="sw-glow sw-glow-b" />
      <header className="sw-header">
        <a className="sw-brand" href="#top" onClick={() => setView('discover')}><span className="sw-brand-icon"><Ticket size={19} /></span><span>seat<span>wise</span></span></a>
        <nav className={`sw-nav ${mobileMenu ? 'is-open' : ''}`}>
          <button className={view === 'discover' ? 'active' : ''} onClick={() => { setView('discover'); setMobileMenu(false) }}>Discover</button>
          {user && <button className={view === 'dashboard' ? 'active' : ''} onClick={() => { setView('dashboard'); setMobileMenu(false) }}>My bookings</button>}
          {canManage && <button className={view === 'organizer' ? 'active' : ''} onClick={() => { void openOrganizer(); setMobileMenu(false) }}>Organizer studio</button>}
        </nav>
        <div className="sw-header-right">
          <span className={`sw-api-pill ${apiOnline ? 'online' : 'offline'}`}><i />{apiOnline ? 'API connected' : 'API offline'}</span>
         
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
          <div className="sw-hero-copy"><div className="sw-eyebrow"><span /> FIND YOUR PLACE IN THE MOMENT</div><h1>Good nights start<br />with <em>great seats.</em></h1><p>Discover the events worth showing up for. Choose your seat, bring your people, and make the moment yours.</p><div className="sw-hero-actions"><button className="sw-button sw-button-primary" onClick={() => document.getElementById('events')?.scrollIntoView({ behavior: 'smooth' })}>Explore events <ArrowRight size={17} /></button><span className="sw-trust-line"><ShieldCheck size={15} /> Secure reservations. Clear pricing.</span></div><div className="sw-hero-stats"><div><strong>{events.length || '—'}</strong><span>Curated events</span></div><div><strong>8 min</strong><span>Seat hold window</span></div><div><strong>1–8</strong><span>Seats per booking</span></div></div></div>
          <div className="sw-hero-art"><div className="sw-hero-art-backdrop" /><div className="sw-art-card"><div className="sw-art-overline"><span>THE SEATWISE EDIT</span><span>01 / 04</span></div><div className="sw-art-poster"><div className="sw-poster-orbit" /><div className="sw-poster-disc" /><div className="sw-poster-copy"><small>LIVE / LOUD / LATE</small><strong>{featured ? featured.title.split(' ').slice(0,2).join('\n').toUpperCase() : 'AFTER\nGLOW'}</strong><span>AN EXPERIENCE IN SOUND</span></div><div className="sw-poster-date"><b>{featured ? dateParts(featured.eventDate).day : '17'}</b><span>{featured ? dateParts(featured.eventDate).month : 'JAN'}</span></div></div><div className="sw-feature-foot"><div><small>{featured?.category ?? 'FEATURED EVENT'} · {featured?.city ?? 'BENGALURU'}</small><strong>{featured?.title ?? 'Discover live experiences'}</strong><span><MapPin size={12} /> {featured?.venue ?? 'Events near you'}</span></div><button onClick={() => featured && void openEvent(featured)} aria-label="View featured event"><ArrowUpRight /></button></div></div><div className="sw-float-note"><span><Check size={14} /></span><div><b>Your seat, your moment.</b><small>Thoughtful booking starts here.</small></div></div></div>
        </section>
        <section className="sw-benefits sw-wrap"><div><Compass /><span><b>Discover more</b><small>Find experiences worth your time</small></span></div><div><Ticket /><span><b>Choose confidently</b><small>See your exact seat before booking</small></span></div><div><Clock3 /><span><b>Book with ease</b><small>Timed holds and clear checkout</small></span></div></section>
        <section className="sw-events sw-wrap" id="events"><div className="sw-section-head"><div><div className="sw-eyebrow"><span /> YOUR NEXT PLAN</div><h2>Find something <em>to look forward to.</em></h2><p>Explore experiences across music, comedy, theatre and more.</p></div><div className="sw-live-label"><i /> LIVE EVENT INVENTORY</div></div>
          <div className="sw-discovery"><label className="sw-search"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search events, artists or places" /></label><div className="sw-category-tabs">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
          {loadingEvents ? <div className="sw-loading"><RefreshCw className="spin" /> Loading published events…</div> : filteredEvents.length ? <div className="sw-event-grid">{filteredEvents.map((event, index) => <EventCard key={event.id} event={event} index={index} onSelect={() => void openEvent(event)} />)}</div> : <div className="sw-empty"><Ticket size={28} /><b>{apiOnline ? 'No events match your search' : 'Connect the SeatWise API to load events'}</b><span>{apiOnline ? 'Try another search or category.' : 'Start PostgreSQL, Redis and the Spring Boot backend, then refresh.'}</span><button className="sw-button sw-button-outline" onClick={() => void loadEvents()}>Refresh events</button></div>}
        </section>
        <section className="sw-organizer-banner sw-wrap"><div className="sw-organizer-icon"><Building2 size={24} /></div><div><small>FOR EVENT ORGANIZERS</small><h3>Put your next event in the spotlight.</h3><p>Publish an event, configure seat inventory and track bookings from one workspace.</p></div>{canManage ? <button className="sw-button sw-button-primary" onClick={() => void openOrganizer()}>Open organizer studio <ArrowRight size={16} /></button> : <button className="sw-button sw-button-outline" onClick={() => { setAuthMode('login'); setAuthOpen(true) }}>Organizer access <ArrowUpRight size={16} /></button>}</section>
      </main>}

      {view === 'dashboard' && <DashboardView user={user} bookings={bookings} onCancel={cancelBooking} onDiscover={() => setView('discover')} />}
      {view === 'organizer' && (
        <OrganizerView
          summary={summary}
          events={organizerEvents}
          busy={busy}
          onCreate={createEvent}
          onUpdate={updateEvent}
          onRefresh={openOrganizer}
        />
      )}

      <footer className="sw-footer sw-wrap"><a className="sw-brand" href="#top"><span className="sw-brand-icon"><Ticket size={18} /></span><span>seat<span>wise</span></span></a><span>Designed for the moments that matter.</span><span>Portfolio project · Demo payments only</span></footer>

      {selectedEvent && <EventModal event={selectedEvent} seats={seats} selectedSeats={selectedSeats} hold={hold} secondsLeft={secondsLeft} busy={busy} onClose={() => { if (hold) { void api.releaseHold(hold.id).catch(() => undefined); setHold(null) } setSelectedEvent(null) }} onToggleSeat={toggleSeat} onHold={createHold} onPay={makePayment} onRefresh={() => void api.seats(selectedEvent.id).then(setSeats)} />}
      {authOpen && <AuthModal mode={authMode} busy={busy} error={authError} onMode={setAuthMode} onClose={() => setAuthOpen(false)} onSubmit={handleAuthSubmit} />}
      {notice && <div className={`sw-toast ${notice.type}`}><span>{notice.type === 'success' ? <Check size={17} /> : notice.type === 'error' ? <AlertCircle size={17} /> : <CircleHelp size={17} />}</span>{notice.text}<button onClick={() => setNotice(null)}><X size={15} /></button></div>}
    </div>
  )
}

function EventCard({ event, index, onSelect }: { event: EventListing; index: number; onSelect: () => void }) {
  const parts = dateParts(event.eventDate)
  return <article className={`sw-event-card theme-${index % 4}`}><button className="sw-event-image" onClick={onSelect} style={event.imageUrl ? { backgroundImage: `linear-gradient(180deg,rgba(4,9,18,.05),rgba(4,9,18,.76)),url(${event.imageUrl})` } : undefined}><span className="sw-image-top"><span>{event.category}</span><span className="sw-date-chip"><b>{parts.day}</b>{parts.month}</span></span><span className="sw-image-title">{event.title.split(' ').slice(0,3).join(' ').toUpperCase()}</span><span className="sw-image-bottom"><span>SEATWISE PRESENTS</span><ArrowUpRight size={18} /></span></button><div className="sw-event-info"><div className="sw-event-meta"><span>{event.availableSeats < 10 ? 'LIMITED AVAILABILITY' : 'SEATS AVAILABLE'}</span><span>{event.availableSeats} left</span></div><h3>{event.title}</h3><p><CalendarDays size={14} /> {dateLabel(event.eventDate)}</p><p><MapPin size={14} /> {event.venue}, {event.city}</p><div className="sw-event-bottom"><div><small>STARTING FROM</small><b>{currency(event.priceFrom)}</b></div><button onClick={onSelect}>Choose seats <ArrowUpRight size={15} /></button></div></div></article>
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
  return <div className="sw-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}><section className="sw-auth-modal" role="dialog" aria-modal="true"><button className="sw-icon-button sw-auth-close" onClick={onClose}><X /></button><div className="sw-auth-brand"><span className="sw-brand-icon"><Ticket size={18}/></span> seat<span>wise</span></div><div className="sw-eyebrow"><span/> YOUR NEXT EXPERIENCE STARTS HERE</div><h2>{mode === 'login' ? 'Welcome back.' : 'Make room for good times.'}</h2><p>{mode === 'login' ? 'Sign in to manage your bookings and reserve your seats.' : 'Create an account to reserve seats and keep your tickets together.'}</p><form onSubmit={submit} className="sw-auth-form">{mode === 'register' && <div className="sw-form-two"><label>First name<input required value={firstName} onChange={(e)=>setFirstName(e.target.value)} placeholder="First name"/></label><label>Last name<input required value={lastName} onChange={(e)=>setLastName(e.target.value)} placeholder="Last name"/></label></div>}<label>Email address<input required type="email" value={email} onChange={(e)=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input required minLength={mode==='register'?8:1} type="password" value={password} onChange={(e)=>setPassword(e.target.value)} placeholder={mode==='register'?'At least 8 characters':'Your password'}/></label>{error && <div className="sw-form-error"><AlertCircle size={15}/>{error}</div>}<button className="sw-button sw-button-primary sw-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16}/></button></form><div className="sw-auth-switch">{mode === 'login' ? 'New to SeatWise?' : 'Already have an account?'} <button onClick={()=>{onMode(mode==='login'?'register':'login')}}>{mode==='login'?'Create an account':'Sign in'}</button></div><div className="sw-demo-credentials"><b>Demo accounts</b><span>Customer: demo@seatwise.dev / SeatWiseDemo@2026</span><span>Organizer: organizer@seatwise.dev / SeatWiseDemo@2026</span></div></section></div>
}

function DashboardView({ user, bookings, onCancel, onDiscover }: { user: UserProfile | null; bookings: Booking[]; onCancel: (booking: Booking) => void; onDiscover: () => void }) {
  const confirmed=bookings.filter(b=>b.status==='CONFIRMED').length;const active=bookings.filter(b=>b.status==='PENDING_PAYMENT').length
  return <main className="sw-page sw-wrap"><div className="sw-page-heading"><div><div className="sw-eyebrow"><span/> YOUR SEATWISE</div><h1>Your moments,<br/><em>all in one place.</em></h1><p>Welcome back, {user?.firstName}. Keep track of your upcoming plans and past bookings.</p></div><button className="sw-button sw-button-primary" onClick={onDiscover}>Discover events <ArrowRight size={16}/></button></div><div className="sw-dashboard-stats"><div><span><Ticket/></span><b>{bookings.length}</b><small>Total bookings</small></div><div><span><Check/></span><b>{confirmed}</b><small>Confirmed</small></div><div><span><Clock3/></span><b>{active}</b><small>Awaiting payment</small></div></div><div className="sw-list-head"><div><h2>Booking history</h2><p>Your reservations and ticket details.</p></div></div>{bookings.length===0?<div className="sw-empty"><Ticket size={28}/><b>No bookings yet</b><span>Find an event and reserve your seats to see it here.</span><button className="sw-button sw-button-primary" onClick={onDiscover}>Explore events</button></div>:<div className="sw-booking-list">{bookings.map((booking)=> <article className="sw-booking-card" key={booking.id}><div className="sw-booking-date"><b>{dateParts(booking.eventDate).day}</b><span>{dateParts(booking.eventDate).month}</span></div><div className="sw-booking-main"><div className="sw-booking-status"><span className={`sw-status status-${booking.status.toLowerCase()}`}>{booking.status.replaceAll('_',' ')}</span><small>{booking.reference}</small></div><h3>{booking.eventTitle}</h3><p><CalendarDays size={14}/>{dateLabel(booking.eventDate)} <i/> <MapPin size={14}/>{booking.venue}, {booking.city}</p><div className="sw-booking-seats">{booking.seatCodes.map(code=><span key={code}>{code}</span>)}</div></div><div className="sw-booking-price"><small>TOTAL</small><b>{currency(booking.totalAmount)}</b>{booking.status==='CONFIRMED' && new Date(booking.eventDate)>new Date() && <button onClick={()=>onCancel(booking)}>Cancel booking</button>}</div></article>)}</div>}</main>
}

function OrganizerView({
  summary,
  events,
  busy,
  onCreate,
  onUpdate,
  onRefresh
}: {
  summary: AdminSummary | null
  events: EventListing[]
  busy: boolean
  onCreate: (data: CreateEventInput) => Promise<void>
  onUpdate: (id: string, data: UpdateEventInput) => Promise<void>
  onRefresh: () => void
}) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('Music')
  const [description, setDescription] = useState('')
  const [venue, setVenue] = useState('')
  const [city, setCity] = useState('Bengaluru')
  const [date, setDate] = useState('')
  const [seatCount, setSeatCount] = useState(60)
  const [price, setPrice] = useState(799)
  const [image, setImage] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)

  function startEditing(event: EventListing) {
    setEditingId(event.id)
    setTitle(event.title)
    setCategory(event.category)
    setDescription(event.description)
    setVenue(event.venue)
    setCity(event.city)

    const parsedDate = new Date(event.eventDate)
    const localDate = new Date(parsedDate.getTime() - parsedDate.getTimezoneOffset() * 60000)
    setDate(localDate.toISOString().slice(0, 16))
    setImage(event.imageUrl ?? '')

    document.getElementById('sw-event-editor')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  }

  function resetForm() {
    setEditingId(null)
    setTitle('')
    setCategory('Music')
    setDescription('')
    setVenue('')
    setCity('Bengaluru')
    setDate('')
    setImage('')
    setSeatCount(60)
    setPrice(799)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!date || Number.isNaN(new Date(date).getTime())) return

    const eventDate = new Date(date).toISOString()

    if (editingId) {
      await onUpdate(editingId, {
        title,
        category,
        description,
        venue,
        city,
        eventDate,
        imageUrl: image
      })
      resetForm()
      return
    }

    await onCreate({
      title,
      category,
      description,
      venue,
      city,
      eventDate,
      imageUrl: image,
      seatCount,
      basePrice: price
    })
    resetForm()
  }

  return (
    <main className="sw-page sw-wrap">
      <div className="sw-page-heading">
        <div>
          <div className="sw-eyebrow"><span /> ORGANIZER WORKSPACE</div>
          <h1>Run your event.<br /><em>Own the experience.</em></h1>
          <p>Publish events and manage your existing events from one place.</p>
        </div>
        <button className="sw-button sw-button-outline" onClick={onRefresh}>
          <RefreshCw size={15} /> Refresh workspace
        </button>
      </div>

      <div className="sw-metric-grid">
        {[
          { label: 'Published events', value: summary?.publishedEvents ?? '—', icon: <CalendarDays /> },
          { label: 'Confirmed bookings', value: summary?.confirmedBookings ?? '—', icon: <Ticket /> },
          { label: 'Pending payments', value: summary?.pendingBookings ?? '—', icon: <Clock3 /> },
          { label: 'Gross confirmed revenue', value: summary ? currency(summary.grossRevenue) : '—', icon: <BarChart3 /> }
        ].map(m => (
          <div className="sw-metric-card" key={m.label}>
            <span>{m.icon}</span>
            <small>{m.label}</small>
            <b>{m.value}</b>
          </div>
        ))}
      </div>

      <section className="sw-panel" style={{ marginBottom: 24 }}>
        <div className="sw-panel-heading">
          <div>
            <small>EVENT MANAGEMENT</small>
            <h2>My events</h2>
            <p>Manage the events you have published.</p>
          </div>
          <CalendarDays size={20} />
        </div>

        {events.length === 0 ? (
          <div className="sw-empty">
            <Ticket size={25} />
            <b>No events found</b>
            <span>Your published events will appear here.</span>
          </div>
        ) : (
          <div className="sw-organizer-events">
            {events.map(event => (
              <article className="sw-organizer-event" key={event.id}>
                <div
                  className="sw-organizer-event-poster"
                  style={event.imageUrl ? { backgroundImage: `url(${event.imageUrl})` } : undefined}
                  role="img"
                  aria-label={`${event.title} poster`}
                >
                  {!event.imageUrl && <Ticket size={24} />}
                </div>
                <div className="sw-organizer-event-details">
                  <small>{event.category} · {event.city}</small>
                  <h3>{event.title}</h3>
                  <p>{event.venue}</p>
                  <p>{dateLabel(event.eventDate)}</p>
                </div>
                <button
                  type="button"
                  className="sw-button sw-button-outline"
                  onClick={() => startEditing(event)}
                >
                  Edit event <ArrowUpRight size={15} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="sw-organizer-layout" id="sw-event-editor">
        <section className="sw-panel">
          <div className="sw-panel-heading">
            <div>
              <small>{editingId ? 'EVENT MANAGEMENT' : 'EVENT SETUP'}</small>
              <h2>{editingId ? 'Edit event' : 'Publish a new event'}</h2>
              <p>
                {editingId
                  ? 'Update event details and replace the poster. Existing seat inventory is unchanged.'
                  : 'SeatWise generates the initial seat inventory automatically.'}
              </p>
            </div>
            {editingId ? <RefreshCw size={20} /> : <Plus size={20} />}
          </div>

          <form className="sw-event-form" onSubmit={(e) => void submit(e)}>
            <label>
              Event title
              <input required maxLength={180} value={title}
                onChange={e => setTitle(e.target.value)} placeholder="Event title" />
            </label>

            <div className="sw-form-two">
              <label>
                Category
                <select value={category} onChange={e => setCategory(e.target.value)}>
                  {['Music', 'Comedy', 'Theatre', 'Conference', 'Other'].map(x =>
                    <option key={x}>{x}</option>
                  )}
                </select>
              </label>
              <label>
                City
                <input required value={city} onChange={e => setCity(e.target.value)} />
              </label>
            </div>

            <label>
              Description
              <textarea required maxLength={3000} value={description}
                onChange={e => setDescription(e.target.value)} />
            </label>

            <div className="sw-form-two">
              <label>
                Venue
                <input required value={venue} onChange={e => setVenue(e.target.value)} />
              </label>
              <label>
                Event date &amp; time
                <input required type="datetime-local" value={date}
                  onChange={e => setDate(e.target.value)} />
              </label>
            </div>

            {!editingId && (
              <div className="sw-form-two">
                <label>
                  Seats
                  <input type="number" min={10} max={260} value={seatCount}
                    onChange={e => setSeatCount(Number(e.target.value))} />
                </label>
                <label>
                  Base price (₹)
                  <input type="number" min={100} value={price}
                    onChange={e => setPrice(Number(e.target.value))} />
                </label>
              </div>
            )}

            <label>
              Poster image URL
              <input value={image} onChange={e => setImage(e.target.value)}
                placeholder="Paste an image URL" />
            </label>

            {image && (
              <img
                src={image}
                alt="Event poster preview"
                style={{
                  width: '100%',
                  maxHeight: 240,
                  objectFit: 'contain',
                  borderRadius: 12
                }}
                onError={e => {
                  e.currentTarget.style.display = 'none'
                }}
              />
            )}

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button className="sw-button sw-button-primary" disabled={busy}>
                {busy ? 'Saving…' : editingId ? 'Save changes' : 'Publish event'}
                <ArrowRight size={16} />
              </button>

              {editingId && (
                <button type="button" className="sw-button sw-button-outline"
                  onClick={resetForm} disabled={busy}>
                  Cancel editing
                </button>
              )}
            </div>
          </form>
        </section>

        <aside className="sw-panel sw-inventory-panel">
          <div className="sw-panel-heading">
            <div>
              <small>INVENTORY HEALTH</small>
              <h2>Seat inventory</h2>
              <p>Current platform-wide seat state.</p>
            </div>
            <Users size={20} />
          </div>

          {summary ? (
            <>
              <div className="sw-inventory-bar">
                <span style={{
                  width: `${
                    summary.bookedSeats + summary.heldSeats + summary.availableSeats
                      ? summary.bookedSeats /
                        (summary.bookedSeats + summary.heldSeats + summary.availableSeats) * 100
                      : 0
                  }%`
                }} />
              </div>
              <div className="sw-inventory-row">
                <i className="dot-available" /><span>Available</span>
                <b>{summary.availableSeats}</b>
              </div>
              <div className="sw-inventory-row">
                <i className="dot-held" /><span>Temporarily held</span>
                <b>{summary.heldSeats}</b>
              </div>
              <div className="sw-inventory-row">
                <i className="dot-booked" /><span>Booked</span>
                <b>{summary.bookedSeats}</b>
              </div>
              <div className="sw-inventory-callout">
                <ShieldCheck size={17} />
                <span>Seat inventory remains unchanged when event details are edited.</span>
              </div>
            </>
          ) : (
            <div className="sw-loading">
              <RefreshCw className="spin" /> Loading summary…
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}
export default App
