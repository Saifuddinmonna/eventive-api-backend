-- =====================================================================
-- EventHive – PostgreSQL schema
-- Run once on an empty database:  psql "$DATABASE_URL" -f schema.sql
-- (or: npm run db:init)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. users
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  email       VARCHAR(255) NOT NULL,
  password    TEXT         NOT NULL,                       -- bcrypt hash, never returned by the API
  role        VARCHAR(20)  NOT NULL DEFAULT 'attendee',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  CONSTRAINT users_email_key       UNIQUE (email),
  CONSTRAINT users_name_not_blank  CHECK (char_length(btrim(name)) > 0),
  CONSTRAINT users_role_check      CHECK (role IN ('attendee', 'organizer'))
);

-- Emails are unique regardless of letter case (Sarah@x.com == sarah@x.com).
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (LOWER(email));

-- ---------------------------------------------------------------------
-- 2. events
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id               INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title            VARCHAR(255)  NOT NULL,
  description      TEXT          NOT NULL,
  category         VARCHAR(100)  NOT NULL,
  date             TIMESTAMPTZ   NOT NULL,
  location         VARCHAR(255)  NOT NULL,
  total_seats      INTEGER       NOT NULL,
  available_seats  INTEGER       NOT NULL,
  price            NUMERIC(10,2) NOT NULL,
  organizer_id     INTEGER       NOT NULL REFERENCES users (id),
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT events_title_not_blank       CHECK (char_length(btrim(title)) > 0),
  CONSTRAINT events_description_not_blank CHECK (char_length(btrim(description)) > 0),
  CONSTRAINT events_category_not_blank    CHECK (char_length(btrim(category)) > 0),
  CONSTRAINT events_location_not_blank    CHECK (char_length(btrim(location)) > 0),
  CONSTRAINT events_total_seats_positive  CHECK (total_seats > 0),
  CONSTRAINT events_available_seats_range CHECK (available_seats >= 0 AND available_seats <= total_seats),
  CONSTRAINT events_price_non_negative    CHECK (price >= 0)
);

CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events (organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_created_at   ON events (created_at DESC);

-- ---------------------------------------------------------------------
-- 3. bookings
--    Deleting an event removes its (cancelled) bookings via ON DELETE CASCADE.
--    The API refuses to delete an event that still has confirmed bookings.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bookings (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id        INTEGER       NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  attendee_id     INTEGER       NOT NULL REFERENCES users (id),
  tickets_booked  INTEGER       NOT NULL,
  total_price     NUMERIC(20,2) NOT NULL,                  -- tickets_booked * event.price at booking time
  status          VARCHAR(20)   NOT NULL DEFAULT 'confirmed',
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

  CONSTRAINT bookings_tickets_positive    CHECK (tickets_booked > 0),
  CONSTRAINT bookings_total_price_check   CHECK (total_price >= 0),
  CONSTRAINT bookings_status_check        CHECK (status IN ('confirmed', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_attendee_created ON bookings (attendee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_event_status     ON bookings (event_id, status);
