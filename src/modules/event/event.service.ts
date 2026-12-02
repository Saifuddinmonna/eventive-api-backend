// Event business logic
import { withTransaction } from "../../config/db";
import { AppError } from "../../utils/AppError";
import * as bookingRepository from "../booking/booking.repository";
import * as eventRepository from "./event.repository";
import type {
  CreateEventInput,
  Event,
  EventWithOrganizer,
  UpdateEventInput,
} from "./event.types";

// Event creation
export const createEvent = (input: CreateEventInput, organizerId: number): Promise<Event> =>
  eventRepository.create(input, organizerId);

// Event listing
export const getEvents = (search?: string): Promise<Event[]> =>
  eventRepository.findAll(search && search.length > 0 ? search : undefined);

// Single event details
export const getEventById = async (id: number): Promise<EventWithOrganizer> => {
  const row = await eventRepository.findByIdWithOrganizer(id);
  if (!row) {
    throw new AppError(404, "Event not found");
  }

  // Organizer data merging
  const { organizer_name, organizer_email, ...event } = row;
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    date: event.date,
    location: event.location,
    total_seats: event.total_seats,
    available_seats: event.available_seats,
    price: event.price,
    organizer_id: event.organizer_id,
    organizer: { id: event.organizer_id, name: organizer_name, email: organizer_email },
    created_at: event.created_at,
    updated_at: event.updated_at,
  };
};

// Event updating
export const updateEvent = (
  id: number,
  fields: UpdateEventInput,
  userId: number,
): Promise<Event> =>
  withTransaction(async (client) => {
    // Row lock kora
    const event = await eventRepository.findByIdForUpdate(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only update events that you organize");
    }

    // Seat count recalculation
    let availableSeats: number | undefined;
    if (fields.total_seats !== undefined) {
      const sold = await bookingRepository.sumConfirmedTickets(id, client);
      availableSeats = fields.total_seats - sold;
      // Sold ticket protection
      if (availableSeats < 0) {
        throw new AppError(
          400,
          `total_seats cannot be lower than the number of tickets already sold (${sold})`,
        );
      }
    }

    return eventRepository.update(id, fields, availableSeats, client);
  });

// Event deleting
export const deleteEvent = (id: number, userId: number): Promise<void> =>
  withTransaction(async (client) => {
    // Event row locking
    const event = await eventRepository.findByIdForUpdate(id, client);
    if (!event) {
      throw new AppError(404, "Event not found");
    }
    if (event.organizer_id !== userId) {
      throw new AppError(403, "You can only delete events that you organize");
    }

    // Confirmed booking checking
    const confirmed = await bookingRepository.countConfirmedByEvent(id, client);
    if (confirmed > 0) {
      throw new AppError(400, "Event cannot be deleted because it has confirmed bookings");
    }

    // Cascade diye cleanup
    await eventRepository.remove(id, client);
  });
