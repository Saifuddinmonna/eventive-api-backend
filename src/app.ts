/// <reference path="./types/express.d.ts" />

// Express app setup
import cors from "cors";
import express, { type Express } from "express";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware";
import authRoutes from "./modules/auth/auth.route";
import bookingRoutes from "./modules/booking/booking.route";
import eventRoutes from "./modules/event/event.route";

const app: Express = express();

// Security header hiding
app.disable("x-powered-by");
// Common middlewares
app.use(cors());
app.use(express.json({ limit: "100kb" }));

// Health check route
app.get("/", (_req, res) => {
  res.status(200).json({ success: true, message: "EventHive API is running", data: null });
});

// API route gulo
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

// Error handling last e
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
