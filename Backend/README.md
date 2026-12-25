# TravelMate

TravelMate is a travel planning website for travelers, tour guides and administrators. Travelers plan trips, build a shortest-route itinerary from OpenStreetMap data, track a budget, find travel companions and book local guides. Guides manage their profile and bookings. Administrators approve guides and review the platform.

Everything shown on the pages comes from the MySQL database through the backend API.

## Technology

| Part | What is used |
|---|---|
| Server | Node.js (20.6 or newer) and Express |
| Database | MySQL (tables are created and upgraded automatically) |
| Pages | HTML, CSS and plain JavaScript in `public/` |
| Sessions | express-session stored in MySQL, bcrypt password hashing |
| Security | helmet (headers), CSRF token, rate limiting, input checks |
| Maps and data | OpenStreetMap (Nominatim, Overpass, OSRM), Open-Meteo weather, Wikipedia text and photos, GeoNames world cities |

## Folder structure

```
server.js            starts the server (runs database migrations first)
app.js               builds the Express app (used by server.js and by the tests)
config/              settings read from environment variables
database/            connection pool, migration runner and migrations/
middleware/          security headers, CSRF, rate limits, login checks, error handling
routes/              API endpoints grouped by feature
services/            business rules: bookings, itinerary, matching, weather, maps, destinations
utils/               input validation helpers
public/              the website (HTML, CSS, JS)
test/                automated tests: API tests (test/api.test.js) and browser workflows (test/e2e)
```

## How the website is built

Every page is plain HTML with empty containers. The page's own script loads its data from the API and fills them, so the database is the only source of data. A page never shows sample records: when there is nothing, it shows an empty-state message, and when a request fails it shows the error with a Retry button.

| File | Responsibility |
|---|---|
| `common.js` | Shared only: CSRF token handling, the `api` helper, small utilities, sidebar and header with the signed-in user, alerts bell, destination search, map helper |
| `dashboard.js`, `plan-trip.js`, `itinerary.js`, `budget.js`, `trip-report.js`, `companions.js`, `messages.js`, `tour-guides.js`, `explore.js` | Traveler pages |
| `guide-dashboard.js`, `guide-bookings.js`, `guide-profile.js`, `guide-earnings.js`, `guide-reviews.js`, `messages.js` | Guide pages |
| `admin-dashboard.js`, `admin-approvals.js`, `admin-bookings.js`, `admin-tourism.js`, `admin-reports.js` | Admin pages |
| `account.js` | My account page for every role (details, privacy, password), opened by clicking your name in the sidebar |
| `login.js`, `signup.js`, `wizard.js` | Login and the sign-up steps (sign-up answers are kept in the browser tab only until sign-up finishes) |

Nothing important is stored in `localStorage`. The signed-in person comes from the server session.

## Setup on Windows

1. Install **Node.js LTS** (nodejs.org) and **MySQL Server**.
2. Create the empty database (use your own MySQL password when asked):
   `"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < schema.sql`
3. Copy `.env.example` to `.env` and fill in `DB_PASSWORD` and `SESSION_SECRET` (a long random text). `.env` is never committed.
4. `npm install`
5. `npm start`, then open http://localhost:3000

Tables are created and upgraded automatically every time the server starts (`database/migrations`). An existing database from an older version is upgraded in place; your accounts, trips and bookings are kept.

Optional:
- Worldwide city search: `npm run import-places` (downloads about 25,000 cities from GeoNames, once).
- First administrator: `npm run admin -- you@example.com "YourPassword1!"`.

## Roles

| Role | Can do |
|---|---|
| Traveler | trips, itinerary, budget and expenses, companions, messages, book and review guides, explore destinations |
| Guide | profile and availability, booking requests (accept, decline, complete), messages, earnings, reviews. Needs admin approval before logging in |
| Admin | approve guides and view their documents, suspend users, bookings, tourism attractions, reports |

## API overview

All endpoints are under `/api`. Changing requests (POST, PUT, PATCH, DELETE) need the `X-CSRF-Token` header (get it from `GET /api/csrf`); the website does this automatically.

| Area | Endpoints |
|---|---|
| Account | `POST /register`, `/login`, `/logout`, `GET/PUT /me` |
| Trips | `GET/POST /trips`, `GET/PUT/DELETE /trips/:id`, `POST /trips/:id/activate` |
| Itinerary | `GET /itinerary`, `POST /itinerary/items`, `PATCH/DELETE /itinerary/items/:id`, `POST /itinerary/days/:day/optimize`, `GET/POST /trip/places`, `POST/DELETE /trips/route` |
| Budget | `GET/POST /expenses`, `PUT/DELETE /expenses/:id`, `GET /expenses/summary`, `GET/PUT /expenses/plan` |
| Companions | `GET /companions`, `POST /companions/:id` (send, accept, decline), `GET /companions/rules` |
| Messages | `GET /chats`, `GET/POST /chats/:id` |
| Guides | `GET /guides`, `GET /guides/:id`, `GET/PUT /profile`, `POST /signup/guide`, `POST /signup/preferences` |
| Bookings | `POST/GET /bookings`, `POST /bookings/:id/status`, `GET /earnings`, `POST/GET /reviews` |
| Discovery | `GET /destinations`, `/places`, `/place-info`, `/explore`, `/weather`, `/notifications` |
| Tourism database | `GET /attractions`, admin: `POST /attractions`, `PUT/DELETE /attractions/:id` |
| Admin | `/admin/guides`, `/admin/users`, `/admin/bookings`, `/admin/analytics`, `/admin/stats`, `/admin/activity`, `/admin/docs/:id` |

## Rules worth knowing

- **Companion match score (0 to 100):** same destination 40, overlapping dates up to 30, shared interests up to 20, similar budget up to 10. Travelers can hide themselves from matching.
- **Bookings:** a guide cannot be booked on dates already confirmed for someone else, or on days they marked unavailable. A traveler can book the same guide again after a completed tour. Allowed changes: pending to accepted, declined or cancelled; accepted to completed or cancelled. Tours whose last day has passed become completed automatically.
- **Itinerary:** saved per trip in the database and editable. Distances come from OpenStreetMap routing when available, otherwise straight lines.
- **Weather:** a forecast for trips within 14 days; later trips show the same dates last year, labelled as typical.

## Security

Passwords are hashed with bcrypt. Sessions are stored in MySQL, regenerated at login and destroyed at logout; a suspended user is logged out on their next request. Login and sign-up are rate limited. Changing requests need a CSRF token and must come from the same site, and no CORS headers are sent. Guide documents are checked by size, declared type and real file signature, stored in the database (not in a public folder) and only served to administrators. SQL uses parameters everywhere. Detailed errors stay in the server log.

For an online (HTTPS) deployment set `NODE_ENV=production`, which makes cookies secure-only and tightens rate limits.

## Tests

**API tests** (`npm test`): 14 groups covering security, accounts, roles, trips, itinerary, expenses, companions, messages, guides, bookings, admin and weather. They run against a throw-away database; set `DB_NAME` to a name containing `test` (for example `travelmate_test`). The tests refuse to run on any other name. They use stand-ins for OpenStreetMap, weather and Wikipedia, so they do not need the internet.

**Browser workflow tests** (`test/e2e/workflows.py`, optional): drive a real browser through four workflows and check that data survives a refresh and that no sample people appear:
- A: traveler registers, plans a trip, gets an itinerary, edits it, adds, edits and deletes expenses, opens the trip report
- B: guide registers and uploads documents, admin approves, traveler books, guide accepts
- C: two travelers match, send and accept a request, exchange messages
- D: admin statistics, bookings, attractions, reports, suspension

Run them with Python and Playwright (`pip install playwright` and `playwright install chromium`): start `node test/e2e/server.js` (with the same test environment variables) and then `python test/e2e/workflows.py`.

## Known limits

- The pages still contain a few inline event handlers, so the Content-Security-Policy allows `'unsafe-inline'`.
- Free public map services are meant for light use. Itinerary building can take a minute and may fail when they are busy.
- Messages refresh by polling every few seconds. There is no real-time (WebSocket) messaging.
- Budgets and prices are in rupees only.
