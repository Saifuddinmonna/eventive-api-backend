// Event input validation
import { z } from "zod";
import {
  dateTimeString,
  positiveInt,
  priceNumber,
  requiredString,
} from "../../utils/validation";

// Event creation rules
export const createEventSchema = z.object({
  title: requiredString("title", 255),
  description: requiredString("description", 10_000),
  category: requiredString("category", 100),
  date: dateTimeString,
  location: requiredString("location", 255),
  total_seats: positiveInt("total_seats"),
  price: priceNumber,
});

// Event update rules
export const updateEventSchema = z
  .object({
    title: requiredString("title", 255),
    description: requiredString("description", 10_000),
    category: requiredString("category", 100),
    date: dateTimeString,
    location: requiredString("location", 255),
    total_seats: positiveInt("total_seats"),
    price: priceNumber,
  })
  .partial()
  // Minimum one field
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one updatable field is required (title, description, category, date, location, total_seats, price)",
  });

// Search query rules
export const listEventsQuerySchema = z.object({
  search: z
    .string({ error: "search must be a single text value" })
    .trim()
    .max(255, "search must be at most 255 characters")
    .optional(),
});

export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
