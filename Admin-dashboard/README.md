# Admin Dashboard

A lightweight, responsive admin dashboard built with **Express** and vanilla **HTML, CSS, and JavaScript**. It features a warm, editorial light/dark theme, crisp inline SVG icons and charts, a 7-day traffic forecast analysis, and full CRUD management for users, content, and site settings.

## Features

- **Overview & Analytics**
  - Live summary cards for Total Users, Active Sessions, Published Content, and Recent Activity.
  - **Weekly Website Traffic** dual-axis SVG bar chart comparing daily visits and signups.
  - **7-Day Traffic Forecast** SVG line chart with `Conservative`, `Baseline`, and `Optimistic` scenarios, confidence range band, projected visits/signups, and expected peak day.
  - **Recent Activity** feed with relative timestamps.
- **Users Management**
  - Search by name, email, or role (press `/` to focus search).
  - Filter by status (`Active`, `Pending`, `Inactive`) and sort by column.
  - Paginated table, bulk selection, deferred delete with **Undo** toast, and **CSV export**.
  - Add/Edit user modal with client- and server-side validation.
- **Content Management**
  - Search by title, author, or category, and filter by status (`Published`, `Review`, `Draft`).
  - One-click **Publish**, Edit modal, and deferred delete with Undo.
- **Settings & UX**
  - Global site configuration (Site Name, Support Email, Default Role, Registrations, Maintenance Mode) with dirty-state tracking.
  - Light and dark mode toggle persisted in `localStorage`.
  - Accessible keyboard navigation (`Tab` trap in modals, `Esc` to close, `/` to search) and responsive mobile sidebar drawer.

## Tech Stack

- **Backend:** Node.js, Express (`^4.21.2`)
- **Frontend:** Vanilla HTML5, CSS3 (custom properties, light/dark themes), ES6+ JavaScript
- **Charts & Icons:** Custom inline SVGs (no external chart or icon libraries)
- **Persistence:** Local JSON storage (`data.json`, auto-created on write)

## Project Structure

```text
Admin-dashboard/
├── package.json
├── server.js          # Express server, validation, and REST API
└── public/
    ├── index.html     # Dashboard layout and inline SVG icons
    ├── styles.css     # Warm light/dark theme tokens and responsive styles
    └── app.js         # State management, API client, charts, and UI logic
```

## Getting Started

1. **Navigate to the project folder:**
   ```bash
   cd Admin-dashboard
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```
   Or run with file watching during development:
   ```bash
   npm run dev
   ```

4. **Open in your browser:**
   Visit `http://localhost:3000` (or set the `PORT` environment variable to use a custom port).

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/overview` | Returns dashboard stats, weekly traffic, and recent activity |
| `GET` | `/api/users` | Lists all users |
| `POST` | `/api/users` | Creates a new user |
| `PUT` | `/api/users/:id` | Updates an existing user |
| `DELETE` | `/api/users/:id` | Deletes a user |
| `GET` | `/api/content` | Lists all content entries |
| `POST` | `/api/content` | Creates a new content entry |
| `PUT` | `/api/content/:id` | Updates or publishes a content entry |
| `DELETE` | `/api/content/:id` | Deletes a content entry |
| `GET` | `/api/settings` | Retrieves global site settings |
| `PUT` | `/api/settings` | Updates global site settings |
