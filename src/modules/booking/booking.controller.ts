// Booking request handlers
import type { RequestHandler } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/response";
import { toId } from "../../utils/validation";
import * as bookingService from "./booking.service";
import type { CreateBookingInput } from "./booking.types";

// Login user checking
const requireUser = (user: Express.Request["user"]) => {
  if (!user) throw new AppError(401, "Authentication required");
  return user;
};

export const createBooking: RequestHandler = async (req, res) => {
  const booking = await bookingService.createBooking(
    requireUser(req.user),
    req.body as CreateBookingInput,
  );
  sendSuccess(res, 201, "Tickets booked successfully", booking);
};

export const getUserBookings: RequestHandler = async (req, res) => {
  const bookings = await bookingService.getUserBookings(requireUser(req.user).id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
};

export const cancelBooking: RequestHandler = async (req, res) => {
  const booking = await bookingService.cancelBooking(requireUser(req.user), toId(req.params.id));
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
};
