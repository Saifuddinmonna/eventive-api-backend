// Booking business logic
import { withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import * as eventRepository from "../event/event.repository";
import * as bookingRepository from "./booking.repository";
import type { AuthPayload } from "../auth/auth.types";
import type {
  Booking,
  BookingWithEvent,
  CreateBookingInput,
} from "./booking.types";

// Ticket booking process
export const createBooking = (user: AuthPayload, input: CreateBookingInput): Promise<Booking> =>
  withTransaction(async (client) => {
    // Event exist checking
    const event = await eventRepository.findByIdForUpdate(input.event_id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }

    // Own event booking block
    if (event.organizer_id === user.id) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }

    // Past event checking
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }

    // Enough seat checking
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    // Seat komano o saving
    await eventRepository.adjustAvailableSeats(event.id, -input.tickets_booked, client);
    return bookingRepository.create(event.id, user.id, input.tickets_booked, client);
  });

// Own booking list
export const getUserBookings = async (userId: number): Promise<BookingWithEvent[]> => {
  const rows = await bookingRepository.findByAttendeeWithEvent(userId);
  return rows.map((row) => ({
    id: row.id,
    event: {
      id: row.event_id,
      title: row.event_title,
      date: row.event_date,
      location: row.event_location,
    },
    tickets_booked: row.tickets_booked,
    total_price: row.total_price,
    status: row.status,
    created_at: row.created_at,
  }));
};

// Booking cancel process
export const cancelBooking = (user: AuthPayload, bookingId: number): Promise<Booking> =>
  withTransaction(async (client) => {
    const booking = await bookingRepository.findByIdForUpdate(bookingId, client);
    if (!booking) {
      throw new AppError(404, "Booking not found");
    }
    // Ownership checking
    if (booking.attendee_id !== user.id) {
      throw new AppError(403, "You can only cancel your own bookings");
    }

    // Double cancel blocking
    if (booking.status === "cancelled") {
      throw new AppError(409, "Booking is already cancelled");
    }

    const event = await eventRepository.findByIdForUpdate(booking.event_id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    // Started event checking
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Booking cannot be cancelled after the event has started");
    }

    // Seat ferot deya
    const cancelled = await bookingRepository.markCancelled(booking.id, client);
    await eventRepository.adjustAvailableSeats(event.id, booking.tickets_booked, client);
    return cancelled;
  });
