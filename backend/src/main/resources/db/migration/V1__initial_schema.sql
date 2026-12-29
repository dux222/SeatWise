CREATE TABLE app_users (
    id UUID PRIMARY KEY,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(24) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_app_users_role CHECK (role IN ('CUSTOMER','ORGANIZER','ADMIN'))
);

CREATE TABLE events (
    id UUID PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    category VARCHAR(40) NOT NULL,
    description TEXT NOT NULL,
    venue VARCHAR(180) NOT NULL,
    city VARCHAR(100) NOT NULL,
    event_date TIMESTAMPTZ NOT NULL,
    image_url VARCHAR(600),
    status VARCHAR(24) NOT NULL,
    organizer_id UUID NOT NULL REFERENCES app_users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_events_status CHECK (status IN ('DRAFT','PUBLISHED','CANCELLED'))
);
CREATE INDEX idx_events_published_date ON events(status, event_date);
CREATE INDEX idx_events_category_city ON events(category, city);

CREATE TABLE seat_inventory (
    id UUID PRIMARY KEY,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    seat_code VARCHAR(16) NOT NULL,
    section_name VARCHAR(40) NOT NULL,
    row_label VARCHAR(8) NOT NULL,
    seat_number INTEGER NOT NULL,
    price NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    status VARCHAR(16) NOT NULL,
    held_by_user_id UUID REFERENCES app_users(id),
    hold_expires_at TIMESTAMPTZ,
    active_booking_id UUID,
    CONSTRAINT uq_event_seat_code UNIQUE(event_id, seat_code),
    CONSTRAINT ck_seat_status CHECK (status IN ('AVAILABLE','HELD','BOOKED'))
);
CREATE INDEX idx_seats_event_status ON seat_inventory(event_id, status);
CREATE INDEX idx_seats_expiry ON seat_inventory(status, hold_expires_at);

CREATE TABLE bookings (
    id UUID PRIMARY KEY,
    reference VARCHAR(32) NOT NULL UNIQUE,
    user_id UUID NOT NULL REFERENCES app_users(id),
    event_id UUID NOT NULL REFERENCES events(id),
    status VARCHAR(24) NOT NULL,
    total_amount NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_booking_status CHECK (status IN ('PENDING_PAYMENT','CONFIRMED','PAYMENT_FAILED','EXPIRED','CANCELLED'))
);
CREATE INDEX idx_bookings_user_created ON bookings(user_id, created_at DESC);
CREATE INDEX idx_bookings_event_status ON bookings(event_id, status);

ALTER TABLE seat_inventory ADD CONSTRAINT fk_seat_active_booking FOREIGN KEY(active_booking_id) REFERENCES bookings(id);

CREATE TABLE booking_seats (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    seat_id UUID NOT NULL REFERENCES seat_inventory(id),
    seat_code VARCHAR(16) NOT NULL,
    unit_price NUMERIC(10,2) NOT NULL,
    CONSTRAINT uq_booking_seat UNIQUE(booking_id, seat_id)
);
CREATE INDEX idx_booking_seats_booking ON booking_seats(booking_id);

CREATE TABLE payments (
    id UUID PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES bookings(id),
    idempotency_key VARCHAR(100) NOT NULL UNIQUE,
    status VARCHAR(16) NOT NULL,
    method VARCHAR(24) NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    provider_reference VARCHAR(80) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_payment_status CHECK (status IN ('SUCCESS','FAILED'))
);
CREATE INDEX idx_payments_booking ON payments(booking_id);
