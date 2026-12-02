// Booking routes definition
import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import { idParamSchema } from "../../utils/validation";
import * as bookingController from "./booking.controller";
import { createBookingSchema } from "./booking.validation";

const router = Router();

// Login kora lagbe
router.use(authenticate, authorize("attendee", "organizer"));

router.post("/", validate({ body: createBookingSchema }), bookingController.createBooking);
router.get("/", bookingController.getUserBookings);
router.patch("/:id/cancel", validate({ params: idParamSchema }), bookingController.cancelBooking);

export default router;
