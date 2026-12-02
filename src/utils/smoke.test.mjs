// API smoke testing
import assert from "node:assert/strict";

// Server address
const BASE = (process.env.BASE_URL ?? "http://localhost:5000").replace(/\/$/, "");
const API = `${BASE}/api/v1`;
const stamp = Date.now();

let passed = 0;
// HTTP request helper
const call = async (method, path, { body, token, raw } = {}) => {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = raw ? token : `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
};
// Test result printing
const check = (name, fn) => async () => {
  try {
    await fn();
    passed++;
    console.log(`  ✔ ${name}`);
  } catch (e) {
    console.error(`  ✘ ${name}\n    ${e.message}`);
    process.exitCode = 1;
  }
};
// Date helper functions
const future = (days) => new Date(Date.now() + days * 86_400_000).toISOString();
const past = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

// Shared test data
const ctx = {};
const steps = [
  // Signup tests
  check("signup organizer → 201, no password in response", async () => {
    const r = await call("POST", "/auth/signup", {
      body: { name: "Sarah Connor", email: `sarah${stamp}@eventhive.com`, password: "securePassword123", role: "organizer" },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.success, true);
    assert.equal(r.json.message, "User registered successfully");
    assert.equal(r.json.data.role, "organizer");
    assert.equal("password" in r.json.data, false);
    ctx.orgEmail = r.json.data.email;
  }),
  check("signup defaults role to attendee", async () => {
    const r = await call("POST", "/auth/signup", {
      body: { name: "Ali Attendee", email: `ali${stamp}@eventhive.com`, password: "securePassword123" },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.data.role, "attendee");
    ctx.attEmail = r.json.data.email;
  }),
  check("signup duplicate email (any letter case) → 409", async () => {
    const r = await call("POST", "/auth/signup", {
      body: { name: "X", email: ctx.attEmail.toUpperCase(), password: "securePassword123" },
    });
    assert.equal(r.status, 409);
  }),
  check("signup validation errors → 400 with errors[]", async () => {
    const r = await call("POST", "/auth/signup", { body: { name: "", email: "bad", password: "1", role: "admin" } });
    assert.equal(r.status, 400);
    assert.equal(r.json.success, false);
    assert.equal(r.json.message, "Validation Error");
    assert.ok(Array.isArray(r.json.errors) && r.json.errors.length >= 3);
    assert.ok(r.json.errors.every((e) => e.field && e.message));
  }),
  check("malformed JSON → 400", async () => {
    const r = await call("POST", "/auth/signup", { body: "{bad json" });
    assert.equal(r.status, 400);
  }),
  // Login tests
  check("login organizer & attendee → 200 + token", async () => {
    const o = await call("POST", "/auth/login", { body: { email: ctx.orgEmail, password: "securePassword123" } });
    assert.equal(o.status, 200);
    assert.equal(o.json.message, "Login successful");
    assert.ok(o.json.data.token);
    assert.deepEqual(Object.keys(o.json.data.user).sort(), ["email", "id", "name", "role"]);
    ctx.orgToken = o.json.data.token;
    ctx.orgId = o.json.data.user.id;
    const a = await call("POST", "/auth/login", { body: { email: ctx.attEmail, password: "securePassword123" } });
    ctx.attToken = a.json.data.token;
    ctx.attId = a.json.data.user.id;
    const payload = JSON.parse(Buffer.from(ctx.orgToken.split(".")[1], "base64url").toString());
    assert.equal(payload.id, ctx.orgId);
    assert.equal(payload.role, "organizer");
  }),
  check("login wrong password / unknown email → 401 same message", async () => {
    const a = await call("POST", "/auth/login", { body: { email: ctx.orgEmail, password: "wrongpass" } });
    const b = await call("POST", "/auth/login", { body: { email: "nobody@nowhere.com", password: "wrongpass" } });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.json.message, b.json.message);
  }),
  check("login validation → 400", async () => {
    const r = await call("POST", "/auth/login", { body: { email: "nope" } });
    assert.equal(r.status, 400);
  }),

  // Event creation tests
  check("create event: no token 401, bad token 401, attendee 403", async () => {
    const body = { title: "T", description: "D", category: "tech", date: future(30), location: "L", total_seats: 5, price: 10 };
    assert.equal((await call("POST", "/events", { body })).status, 401);
    assert.equal((await call("POST", "/events", { body, token: "garbage" })).status, 401);
    assert.equal((await call("POST", "/events", { body, token: ctx.attToken })).status, 403);
  }),
  check("create event → 201, organizer_id from token, available = total, price string", async () => {
    const r = await call("POST", "/events", {
      token: ctx.orgToken,
      body: {
        title: "TypeScript Advanced Architecture",
        description: "Deep dive into enterprise TS patterns and modular design.",
        category: "tech",
        date: future(30),
        location: "Dhaka Tech Hub",
        total_seats: 50,
        price: 1500.0,
        organizer_id: 9999,
      },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.data.organizer_id, ctx.orgId);
    assert.equal(r.json.data.available_seats, 50);
    assert.equal(r.json.data.price, "1500.00");
    assert.equal(typeof r.json.data.total_seats, "number");
    ctx.eventId = r.json.data.id;
  }),
  check("create event: raw token (no Bearer) accepted", async () => {
    const r = await call("POST", "/events", {
      token: ctx.orgToken,
      raw: true,
      body: { title: "Raw token", description: "D", category: "music", date: future(5), location: "L", total_seats: 1, price: 0 },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.data.price, "0.00");
    ctx.freeEventId = r.json.data.id;
  }),
  check("create event validation (seats 0, negative price, bad date) → 400", async () => {
    const base = { title: "T", description: "D", category: "tech", date: future(3), location: "L", total_seats: 5, price: 10 };
    for (const bad of [{ total_seats: 0 }, { price: -1 }, { date: "not-a-date" }, { title: "" }, { price: 1.234 }, { total_seats: 2.5 }]) {
      const r = await call("POST", "/events", { token: ctx.orgToken, body: { ...base, ...bad } });
      assert.equal(r.status, 400, JSON.stringify(bad));
      assert.ok(r.json.errors?.length > 0);
    }
  }),
  // Event reading tests
  check("list events: public, newest first, search ILIKE, no match → []", async () => {
    const all = await call("GET", "/events");
    assert.equal(all.status, 200);
    assert.ok(all.json.data.length >= 2);
    assert.equal(all.json.data[0].id, ctx.freeEventId);
    const s = await call("GET", "/events?search=typescript");
    assert.equal(s.status, 200);
    assert.ok(s.json.data.some((e) => e.id === ctx.eventId));
    assert.ok(!s.json.data.some((e) => e.id === ctx.freeEventId));
    const d = await call("GET", "/events?search=MODULAR%20DESIGN");
    assert.ok(d.json.data.some((e) => e.id === ctx.eventId));
    const none = await call("GET", "/events?search=zzzznomatchzzzz");
    assert.equal(none.status, 200);
    assert.deepEqual(none.json.data, []);
    const wild = await call("GET", "/events?search=%25");
    assert.deepEqual(wild.json.data, []);
  }),
  check("get event by id → organizer object; 404; 400", async () => {
    const r = await call("GET", `/events/${ctx.eventId}`);
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.data.organizer, { id: ctx.orgId, name: "Sarah Connor", email: ctx.orgEmail });
    assert.equal((await call("GET", "/events/999999")).status, 404);
    assert.equal((await call("GET", "/events/abc")).status, 400);
    assert.equal((await call("GET", "/events/0")).status, 400);
    assert.equal((await call("GET", "/events/99999999999")).status, 400);
  }),

  // Booking tests
  check("book: validation 400, 404, 401", async () => {
    assert.equal((await call("POST", "/bookings", { body: { event_id: ctx.eventId, tickets_booked: 1 } })).status, 401);
    assert.equal((await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: ctx.eventId, tickets_booked: 0 } })).status, 400);
    assert.equal((await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: "x", tickets_booked: 1 } })).status, 400);
    assert.equal((await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: 999999, tickets_booked: 1 } })).status, 404);
  }),
  check("book: organizer on own event → 403", async () => {
    const r = await call("POST", "/bookings", { token: ctx.orgToken, body: { event_id: ctx.eventId, tickets_booked: 1 } });
    assert.equal(r.status, 403);
  }),
  check("book 2 tickets → 201, total_price 3000.00, seats 48", async () => {
    const r = await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: ctx.eventId, tickets_booked: 2 } });
    assert.equal(r.status, 201);
    assert.equal(r.json.message, "Tickets booked successfully");
    assert.equal(r.json.data.total_price, "3000.00");
    assert.equal(r.json.data.status, "confirmed");
    assert.equal(r.json.data.attendee_id, ctx.attId);
    ctx.bookingId = r.json.data.id;
    const e = await call("GET", `/events/${ctx.eventId}`);
    assert.equal(e.json.data.available_seats, 48);
  }),
  check("book more than available → 400", async () => {
    const r = await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: ctx.eventId, tickets_booked: 49 } });
    assert.equal(r.status, 400);
    assert.equal(r.json.message, "Insufficient available seats for this event");
  }),
  check("concurrent booking of the last seat: exactly one wins", async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => call("POST", "/bookings", { token: ctx.attToken, body: { event_id: ctx.freeEventId, tickets_booked: 1 } })),
    );
    const statuses = results.map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 400, 400, 400, 400]);
    const e = await call("GET", `/events/${ctx.freeEventId}`);
    assert.equal(e.json.data.available_seats, 0);
  }),
  check("get bookings: only own, nested event, newest first; empty → []", async () => {
    const r = await call("GET", "/bookings", { token: ctx.attToken });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.length >= 2);
    const b = r.json.data.find((x) => x.id === ctx.bookingId);
    assert.deepEqual(Object.keys(b.event).sort(), ["date", "id", "location", "title"]);
    assert.equal(b.event.id, ctx.eventId);
    assert.ok(new Date(r.json.data[0].created_at) >= new Date(r.json.data[1].created_at));
    const o = await call("GET", "/bookings", { token: ctx.orgToken });
    assert.equal(o.status, 200);
    assert.deepEqual(o.json.data, []);
    assert.equal((await call("GET", "/bookings")).status, 401);
  }),

  // Event update tests
  check("update event: 401, attendee 403, non-owner organizer 403, 404, empty body 400", async () => {
    assert.equal((await call("PATCH", `/events/${ctx.eventId}`, { body: { title: "x" } })).status, 401);
    assert.equal((await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.attToken, body: { title: "x" } })).status, 403);
    const other = await call("POST", "/auth/signup", { body: { name: "Other Org", email: `other${stamp}@eventhive.com`, password: "securePassword123", role: "organizer" } });
    const login = await call("POST", "/auth/login", { body: { email: other.json.data.email, password: "securePassword123" } });
    ctx.otherToken = login.json.data.token;
    assert.equal((await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.otherToken, body: { title: "x" } })).status, 403);
    assert.equal((await call("PATCH", "/events/999999", { token: ctx.orgToken, body: { title: "x" } })).status, 404);
    assert.equal((await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.orgToken, body: {} })).status, 400);
    assert.equal((await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.orgToken, body: { organizer_id: 5 } })).status, 400);
  }),
  check("update event: 50 total, 2 sold → total 60 gives available 58; price change keeps old booking price", async () => {
    const r = await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.orgToken, body: { title: "TypeScript Masterclass", total_seats: 60, price: 2000 } });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.title, "TypeScript Masterclass");
    assert.equal(r.json.data.total_seats, 60);
    assert.equal(r.json.data.available_seats, 58);
    assert.equal(r.json.data.price, "2000.00");
    assert.ok(new Date(r.json.data.updated_at) > new Date(r.json.data.created_at));
    const b = await call("GET", "/bookings", { token: ctx.attToken });
    assert.equal(b.json.data.find((x) => x.id === ctx.bookingId).total_price, "3000.00");
  }),
  check("update event: total_seats below sold → 400; only price keeps seats", async () => {
    const low = await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.orgToken, body: { total_seats: 1 } });
    assert.equal(low.status, 400);
    const ok = await call("PATCH", `/events/${ctx.eventId}`, { token: ctx.orgToken, body: { price: 1500 } });
    assert.equal(ok.json.data.available_seats, 58);
  }),

  // Cancel tests
  check("cancel: 404, other user 403, then 200 and seats returned", async () => {
    assert.equal((await call("PATCH", "/bookings/999999/cancel", { token: ctx.attToken })).status, 404);
    assert.equal((await call("PATCH", `/bookings/${ctx.bookingId}/cancel`, { token: ctx.orgToken })).status, 403);
    assert.equal((await call("PATCH", "/bookings/abc/cancel", { token: ctx.attToken })).status, 400);
    assert.equal((await call("PATCH", `/bookings/${ctx.bookingId}/cancel`)).status, 401);
    assert.equal((await call("DELETE", `/events/${ctx.eventId}`, { token: ctx.orgToken })).status, 400);
    const r = await call("PATCH", `/bookings/${ctx.bookingId}/cancel`, { token: ctx.attToken });
    assert.equal(r.status, 200);
    assert.equal(r.json.message, "Booking cancelled successfully");
    assert.equal(r.json.data.status, "cancelled");
    const e = await call("GET", `/events/${ctx.eventId}`);
    assert.equal(e.json.data.available_seats, 60);
  }),
  check("cancel twice → 409", async () => {
    assert.equal((await call("PATCH", `/bookings/${ctx.bookingId}/cancel`, { token: ctx.attToken })).status, 409);
  }),
  check("past events: booking → 400; cancel after event started → 400", async () => {
    const pastEvent = await call("POST", "/events", { token: ctx.orgToken, body: { title: "Past", description: "D", category: "tech", date: past(2), location: "L", total_seats: 5, price: 5 } });
    assert.equal(pastEvent.status, 201);
    const book = await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: pastEvent.json.data.id, tickets_booked: 1 } });
    assert.equal(book.status, 400);

    const fut = await call("POST", "/events", { token: ctx.orgToken, body: { title: "Soon", description: "D", category: "tech", date: future(1), location: "L", total_seats: 5, price: 5 } });
    const bk = await call("POST", "/bookings", { token: ctx.attToken, body: { event_id: fut.json.data.id, tickets_booked: 1 } });
    assert.equal(bk.status, 201);
    await call("PATCH", `/events/${fut.json.data.id}`, { token: ctx.orgToken, body: { date: past(1) } });
    const c = await call("PATCH", `/bookings/${bk.json.data.id}/cancel`, { token: ctx.attToken });
    assert.equal(c.status, 400);
  }),
  // Event deletion tests
  check("delete event: attendee 403, non-owner 403, 404, 200 after cancel (cascade)", async () => {
    assert.equal((await call("DELETE", `/events/${ctx.eventId}`, { token: ctx.attToken })).status, 403);
    assert.equal((await call("DELETE", `/events/${ctx.eventId}`, { token: ctx.otherToken })).status, 403);
    assert.equal((await call("DELETE", "/events/999999", { token: ctx.orgToken })).status, 404);
    const r = await call("DELETE", `/events/${ctx.eventId}`, { token: ctx.orgToken });
    assert.equal(r.status, 200);
    assert.equal(r.json.message, "Event deleted successfully");
    assert.equal(r.json.data, null);
    assert.equal((await call("GET", `/events/${ctx.eventId}`)).status, 404);
    const b = await call("GET", "/bookings", { token: ctx.attToken });
    assert.ok(!b.json.data.some((x) => x.id === ctx.bookingId));
  }),
  check("unknown route → 404 JSON", async () => {
    const res = await fetch(`${API}/nope`);
    assert.equal(res.status, 404);
    assert.equal((await res.json()).success, false);
  }),
];

// Tests running
for (const step of steps) await step();
console.log(`\n${passed}/${steps.length} checks passed`);
