// Event routes definition
import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware";
import { validate } from "../../middleware/validate.middleware";
import { idParamSchema } from "../../utils/validation";
import * as eventController from "./event.controller";
import {
  createEventSchema,
  listEventsQuerySchema,
  updateEventSchema,
} from "./event.validation";

const router = Router();

// Sobar jonno open
router.get("/", validate({ query: listEventsQuerySchema }), eventController.getEvents);
router.get("/:id", validate({ params: idParamSchema }), eventController.getEventById);

// Only organizer access
router.post(
  "/",
  authenticate,
  authorize("organizer"),
  validate({ body: createEventSchema }),
  eventController.createEvent,
);
router.patch(
  "/:id",
  authenticate,
  authorize("organizer"),
  validate({ params: idParamSchema, body: updateEventSchema }),
  eventController.updateEvent,
);
router.delete(
  "/:id",
  authenticate,
  authorize("organizer"),
  validate({ params: idParamSchema }),
  eventController.deleteEvent,
);

export default router;
