// Events table queries
import { pool, type Queryable } from "../../config/db";
import type {
  CreateEventInput,
  Event,
  EventOrganizerRow,
  UpdateEventInput,
} from "./event.types";

// Common column list
const EVENT_COLUMNS = `id, title, description, category, date, location,
  total_seats, available_seats, price, organizer_id, created_at, updated_at`;

// Wildcard character escaping
const escapeLike = (value: string): string => value.replace(/[\\%_]/g, "\\$&");

// New event saving
export const create = async (
  input: CreateEventInput,
  organizerId: number,
  db: Queryable = pool,
): Promise<Event> => {
  const result = await db.query<Event>(
    `INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8)
     RETURNING ${EVENT_COLUMNS}`,
    [
      input.title,
      input.description,
      input.category,
      input.date,
      input.location,
      input.total_seats,
      input.price,
      organizerId,
    ],
  );
  return result.rows[0] as Event;
};

// All events listing
export const findAll = async (search?: string, db: Queryable = pool): Promise<Event[]> => {
  // Search thakle filter
  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    const result = await db.query<Event>(
      `SELECT ${EVENT_COLUMNS}
         FROM events
        WHERE title ILIKE $1 OR description ILIKE $1
        ORDER BY created_at DESC, id DESC`,
      [pattern],
    );
    return result.rows;
  }

  const result = await db.query<Event>(
    `SELECT ${EVENT_COLUMNS} FROM events ORDER BY created_at DESC, id DESC`,
  );
  return result.rows;
};

// Event with organizer
export const findByIdWithOrganizer = async (
  id: number,
  db: Queryable = pool,
): Promise<EventOrganizerRow | null> => {
  const result = await db.query<EventOrganizerRow>(
    `SELECT e.id, e.title, e.description, e.category, e.date, e.location,
            e.total_seats, e.available_seats, e.price, e.organizer_id,
            e.created_at, e.updated_at,
            u.name  AS organizer_name,
            u.email AS organizer_email
       FROM events e
       JOIN users u ON u.id = e.organizer_id
      WHERE e.id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
};

// Simple event lookup
export const findById = async (id: number, db: Queryable = pool): Promise<Event | null> => {
  const result = await db.query<Event>(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
};

// Row locking lookup
export const findByIdForUpdate = async (id: number, db: Queryable): Promise<Event | null> => {
  const result = await db.query<Event>(
    `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1 FOR UPDATE`,
    [id],
  );
  return result.rows[0] ?? null;
};

// Allowed update columns
const UPDATABLE_COLUMNS = [
  "title",
  "description",
  "category",
  "date",
  "location",
  "total_seats",
  "price",
] as const;

// Dynamic update query
export const update = async (
  id: number,
  fields: UpdateEventInput,
  availableSeats: number | undefined,
  db: Queryable = pool,
): Promise<Event> => {
  const assignments: string[] = [];
  const values: unknown[] = [];

  for (const column of UPDATABLE_COLUMNS) {
    const value = fields[column];
    if (value !== undefined) {
      values.push(value);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  if (availableSeats !== undefined) {
    values.push(availableSeats);
    assignments.push(`available_seats = $${values.length}`);
  }

  assignments.push("updated_at = NOW()");
  values.push(id);

  const result = await db.query<Event>(
    `UPDATE events
        SET ${assignments.join(", ")}
      WHERE id = $${values.length}
      RETURNING ${EVENT_COLUMNS}`,
    values,
  );
  return result.rows[0] as Event;
};

// Seat count changing
export const adjustAvailableSeats = async (
  id: number,
  delta: number,
  db: Queryable = pool,
): Promise<void> => {
  await db.query(
    `UPDATE events
        SET available_seats = available_seats + $1::integer,
            updated_at = NOW()
      WHERE id = $2`,
    [delta, id],
  );
};

// Event deletion
export const remove = async (id: number, db: Queryable = pool): Promise<void> => {
  await db.query(`DELETE FROM events WHERE id = $1`, [id]);
};
