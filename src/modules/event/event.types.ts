// Event related types
export interface Event {
  id: number;
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  available_seats: number;
  price: string;
  organizer_id: number;
  created_at: Date;
  updated_at: Date;
}

export interface EventOrganizer {
  id: number;
  name: string;
  email: string;
}

export interface EventWithOrganizer extends Event {
  organizer: EventOrganizer;
}

// Join query row
export interface EventOrganizerRow extends Event {
  organizer_name: string;
  organizer_email: string;
}

export interface CreateEventInput {
  title: string;
  description: string;
  category: string;
  date: Date;
  location: string;
  total_seats: number;
  price: number;
}

// Optional update fields
export type UpdateEventInput = Partial<CreateEventInput>;
