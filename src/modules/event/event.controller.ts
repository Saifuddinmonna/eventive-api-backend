// Event request handlers
import type { RequestHandler } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/response";
import { toId } from "../../utils/validation";
import * as eventService from "./event.service";
import type { ListEventsQuery } from "./event.validation";
import type { CreateEventInput, UpdateEventInput } from "./event.types";

// Logged in user id
const currentUserId = (userId: number | undefined): number => {
  if (userId === undefined) throw new AppError(401, "Authentication required");
  return userId;
};

// Organizer id from token
export const createEvent: RequestHandler = async (req, res) => {
  const organizerId = currentUserId(req.user?.id);
  const event = await eventService.createEvent(req.body as CreateEventInput, organizerId);
  sendSuccess(res, 201, "Event created successfully", event);
};

// Public event list
export const getEvents: RequestHandler = async (_req, res) => {
  const { search } = res.locals.query as ListEventsQuery;
  const events = await eventService.getEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
};

// Public single event
export const getEventById: RequestHandler = async (req, res) => {
  const event = await eventService.getEventById(toId(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
};

// Event update request
export const updateEvent: RequestHandler = async (req, res) => {
  const event = await eventService.updateEvent(
    toId(req.params.id),
    req.body as UpdateEventInput,
    currentUserId(req.user?.id),
  );
  sendSuccess(res, 200, "Event updated successfully", event);
};

// Event delete request
export const deleteEvent: RequestHandler = async (req, res) => {
  await eventService.deleteEvent(toId(req.params.id), currentUserId(req.user?.id));
  sendSuccess(res, 200, "Event deleted successfully", null);
};
