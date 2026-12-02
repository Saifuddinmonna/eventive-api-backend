// Bookings table queries akhane theke suro 
import { pool, type Queryable } from "../../config/db";
import type { Booking, BookingWithEventRow } from "./booking.types";

const BOOKING_COLUMNS = `id, event_id, attendee_id, tickets_booked, total_price, status, created_at, updated_at`;

// New booking saving
export const create = async (
  eventId: number,
  attendeeId: number,
  ticketsBooked: number,
  db: Queryable = pool,
): Promise<Booking> => {
  const result = await db.query<Booking>(
    `INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     SELECT e.id, $2::integer, $3::integer, e.price * $3::integer, 'confirmed'
       FROM events e
      WHERE e.id = $1::integer
     RETURNING ${BOOKING_COLUMNS}`,
    [eventId, attendeeId, ticketsBooked],
  );
  return result.rows[0] as Booking;
};

// Booking row locking
export const findByIdForUpdate = async (id: number, db: Queryable): Promise<Booking | null> => {
  const result = await db.query<Booking>(
    `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return result.rows[0] ?? null;
};

// Status cancelled kora
export const markCancelled = async (id: number, db: Queryable = pool): Promise<Booking> => {
  const result = await db.query<Booking>(
    `UPDATE bookings
        SET status = 'cancelled', updated_at = NOW()
      WHERE id = $1
      RETURNING ${BOOKING_COLUMNS}`,
    [id],
  );
  return result.rows[0] as Booking;
};

// User er booking list
export const findByAttendeeWithEvent = async (
  attendeeId: number,
  db: Queryable = pool,
): Promise<BookingWithEventRow[]> => {
  const result = await db.query<BookingWithEventRow>(
    `SELECT b.id, b.tickets_booked, b.total_price, b.status, b.created_at,
            e.id       AS event_id,
            e.title    AS event_title,
            e.date     AS event_date,
            e.location AS event_location
       FROM bookings b
       JOIN events e ON e.id = b.event_id
      WHERE b.attendee_id = $1
      ORDER BY b.created_at DESC, b.id DESC`,
    [attendeeId],
  );
  return result.rows;
};

// Sold ticket count
export const sumConfirmedTickets = async (eventId: number, db: Queryable = pool): Promise<number> => {
  const result = await db.query<{ sold: string }>(
    `SELECT COALESCE(SUM(tickets_booked), 0)::text AS sold
       FROM bookings
      WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.sold ?? 0);
};

// Confirmed booking count
export const countConfirmedByEvent = async (eventId: number, db: Queryable = pool): Promise<number> => {
  const result = await db.query<{ total: string }>(
    `SELECT COUNT(*)::text AS total
       FROM bookings
      WHERE event_id = $1 AND status = 'confirmed'`,
    [eventId],
  );
  return Number(result.rows[0]?.total ?? 0);
};
