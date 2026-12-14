# Secure Notes App — Frontend

A plain HTML, CSS, and JavaScript frontend for the Secure Notes API. No frameworks, no build tools, no bundlers — just static files that talk to the backend over the API. This README explains what was built, how it works, and how it satisfies the assessment's frontend requirements.

---

## Table of Contents

1. [What This Project Is](#what-this-project-is)
2. [Tech Stack](#tech-stack)
3. [How to Run This Project Locally](#how-to-run-this-project-locally)
4. [Connecting to the Backend](#connecting-to-the-backend)
5. [Folder & File Structure](#folder--file-structure)
6. [Pages Explained](#pages-explained)
7. [How Authentication Works on the Frontend](#how-authentication-works-on-the-frontend)
8. [How the App Talks to the API](#how-the-app-talks-to-the-api)
9. [Features Walkthrough (Mapped to Assessment Requirements)](#features-walkthrough-mapped-to-assessment-requirements)
10. [Deployment](#deployment)
11. [Known Limitations](#known-limitations)
12. [Requirement Checklist (Quick Summary)](#requirement-checklist-quick-summary)

---

## What This Project Is

This is the **frontend/client** half of the Secure Notes App — the part a real person actually sees and clicks on in their browser. It is a simple, functional multi-page website that:

- Lets a person **register** a new account or **log in** to an existing one.
- Once logged in, lets them **create, view, edit, and delete their own private notes**.
- Lets any logged-in person **publish a short public post**, and look up any user's public posts (demonstrating the backend's `$lookup` aggregation).
- If the logged-in person is an **admin**, shows an extra **Admin Dashboard** page where they can manage all users, view every note in the system, and see a live report of users grouped by shared interests (demonstrating the backend's grouping aggregation).

It deliberately uses **no frontend framework** (no React, no Vue) — plain HTML/CSS/JavaScript was a sufficient and appropriate choice for an assessment focused on backend architecture, and it keeps the project simple to run, review, and deploy with zero build steps.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Structure | Plain HTML5 |
| Styling | Plain CSS |
| Logic | Vanilla JavaScript (`fetch` API, no libraries) |
| Local dev server | `serve` (via `npx`) — any static file server works |

---

## How to Run This Project Locally

```bash
# 1. Clone this repository
git clone https://github.com/ZackSid07/secure-notes-frontend.git
cd secure-notes-frontend

# 2. Serve the files (no build/install needed)
npx serve -l 3000

# 3. Open in your browser
http://localhost:3000
```

Because there's no build step, you could also just open `index.html` directly in a browser — but serving it over `localhost` is recommended, since some browsers restrict certain JavaScript behavior on `file://` URLs.

---

## Connecting to the Backend

All API calls go through a single constant at the top of `app.js`:

```js
const API_BASE = "https://secure-notes-backend-3r7r.onrender.com/api";
```

If you want to run this frontend against a **different** backend (e.g. your own local backend running on `localhost:5000`), this is the **only line you need to change**:

```js
const API_BASE = "http://localhost:5000/api";
```

This single-source-of-truth approach means there's no hunting through multiple files to update URLs — everything in the app references `API_BASE`.

---

## Folder & File Structure

```
frontend/
├── index.html         → Login & registration page (the entry point)
├── notes.html          → Logged-in user's notes dashboard + public posts demo
├── admin.html           → Admin-only dashboard (hidden/blocked for non-admins)
├── app.js               → All application logic (API calls, page behavior, rendering)
├── style.css            → All styling
└── README.md            → this file
```

**Why this structure?** Each HTML file represents one distinct "page" the user can land on, and `app.js` detects which page it's on (via a `data-page` attribute on the `<body>` tag) and runs the relevant logic — this keeps things simple without needing a client-side router or framework.

---

## Pages Explained

### `index.html` — Login & Register
- The landing page. Shows two forms: login and registration.
- If a valid login token already exists in the browser session, the user is automatically redirected straight to `notes.html` — no need to log in twice in the same session.
- On successful login, the server's JWT token is saved, and the user is redirected to `notes.html`.
- On successful registration, a message confirms success and invites the user to log in (we don't auto-login after registration, to keep the register → login flow explicit and easy to follow/demo).

### `notes.html` — Notes Dashboard
- Requires being logged in (redirects back to `index.html` otherwise).
- Shows the logged-in user's role and ID in a small badge at the top.
- A form to create a new note, which turns into an "edit" form when you click **Edit** on an existing note.
- A paginated list of the user's own notes, 5 per page, each with **Edit** and **Delete** buttons.
- A small "Public Posts" section: a form to publish a short public post, plus a lookup tool that fetches **any** user's public posts by their user ID — this is the page that demonstrates the backend's `$lookup` aggregation endpoint in action.
- If the user is an admin, a link to the Admin Dashboard appears in the navigation.

### `admin.html` — Admin Dashboard
- Requires being logged in **and** having the `admin` role. A non-admin who navigates here directly sees a clear "403 Forbidden" message instead of the dashboard content — the page checks the role client-side for display purposes, but the **real** enforcement always happens on the backend (the frontend check is just for a clean user experience; it is never the actual security boundary).
- **User management:** a form to create new users (with an explicit role dropdown), and a paginated table of all users with **Edit** and **Delete** actions.
- **All notes (system-wide):** a paginated table showing every note in the entire system, regardless of owner — something only an admin can see.
- **Interests report:** a button that fetches and displays the live aggregation pipeline result — a table of each interest, how many users share it, and who they are.

---

## How Authentication Works on the Frontend

1. On login, the backend returns a JWT. This token is stored in the browser's **`sessionStorage`** (not `localStorage`) — meaning it's automatically cleared when the browser tab is closed, which is a reasonable, low-friction security default for a demo app.
2. Every subsequent API request automatically attaches this token as an `Authorization: Bearer <token>` header (handled centrally in the `api()` helper function in `app.js`).
3. The token itself is decoded client-side (just the payload, not verified — real verification always happens on the server) to read the user's `id` and `role`, so the UI knows what to show (e.g. whether to show the Admin link).
4. If any API call ever returns `401 Unauthorized` (e.g. the token expired), the frontend automatically clears the session and redirects back to the login page — so a user is never stuck staring at a broken page.

---

## How the App Talks to the API

All network calls go through one shared helper function, `api(path, options)`, in `app.js`. This function:
- Automatically prepends `API_BASE` to every request.
- Automatically attaches the `Authorization` header when a token exists.
- Automatically parses the JSON response.
- Automatically throws a clean, readable error (using the backend's own error message) if the request failed, so every form on the site can show the actual problem (e.g. "Email already registered") instead of a generic failure.

This means every feature in the app — notes, posts, admin actions — reuses the exact same reliable request logic, rather than each page reinventing its own `fetch` calls.

---

## Features Walkthrough (Mapped to Assessment Requirements)

| Assessment requirement | How it's demonstrated in this frontend |
|---|---|
| User registration & login | `index.html` — full working forms, real error messages from backend |
| JWT-based session handling | Token stored in `sessionStorage`, attached to every request automatically |
| Authenticated note CRUD | `notes.html` — create, edit, delete all working against the live backend |
| Pagination | Both the notes list and (for admins) the users/notes tables use real page/next/prev controls tied to the backend's pagination response |
| Role-based UI | Admin link and Admin Dashboard only appear/work for `role: admin` accounts; non-admins see a blocked message |
| Aggregation pipeline #1 (interests grouping) | `admin.html` — "Load Interests Report" button renders the live grouped data |
| Aggregation pipeline #2 (`$lookup`) | `notes.html` — the public posts lookup tool fetches a user + their posts in one call |
| Clean error handling | Every form shows the backend's actual error message (e.g. validation failures, duplicate email, 404s) rather than a generic alert |

---

## Deployment

| Item | Value |
|---|---|
| Hosting platform | Netlify (Free Tier) |
| Live URL | `https://relaxed-kleicha-83226b.netlify.app` |
| Deploys from | GitHub (this repository), `main` branch |
| Build command | none — static files served as-is |
| Backend it talks to | `https://secure-notes-backend-3r7r.onrender.com/api` |

Because this is a static site with no build step, deployment is simple: Netlify just serves the files in this repository directly. Any future `git push` to `main` automatically redeploys the live site.

---

## Known Limitations

Being transparent about trade-offs made for the scope of this assessment:

- No client-side routing library — navigation is done via plain `<a href>` links between separate HTML pages. This is intentional simplicity, appropriate for the project's size.
- `sessionStorage` (not a more persistent storage) is used for the login token, so logging in again is required after closing the browser tab — a deliberate, low-risk default for a demo/assessment app.
- The admin role check on `admin.html` is for **UI purposes only**; it is not a security boundary. All real authorization is enforced server-side (see backend README) — this is the correct way to design this, since client-side code can always be bypassed by a determined user.
- Backend is on Render's free tier, so the very first request after a period of inactivity can take 30–50 seconds while the server "wakes up." This is a hosting characteristic, not an app bug.

---

## Requirement Checklist (Quick Summary)

| Requirement | Status | Where |
|---|---|---|
| Working registration/login UI | ✅ | `index.html` |
| Notes CRUD UI, scoped to logged-in user | ✅ | `notes.html` |
| Pagination UI | ✅ | `notes.html`, `admin.html` |
| Admin-only dashboard | ✅ | `admin.html` |
| Demonstrates `$lookup` aggregation | ✅ | public posts lookup, `notes.html` |
| Demonstrates group/unwind aggregation | ✅ | interests report, `admin.html` |
| Frontend hosted live | ✅ | Netlify, link above |
| GitHub repository | ✅ | this repository |
| Connects to live backend (not localhost) | ✅ | `API_BASE` points to live Render URL |
