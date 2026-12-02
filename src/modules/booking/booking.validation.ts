// Booking input validation
import { z } from "zod";
import { positiveInt } from "../../utils/validation";

export const createBookingSchema = z.object({
  event_id: positiveInt("event_id"),
  tickets_booked: positiveInt("tickets_booked"),
});
