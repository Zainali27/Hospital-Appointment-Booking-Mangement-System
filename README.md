# Yahya Hospital - Appointment Booking (HCI Lab Project)

A web application with a separate **frontend**, **backend** and **database**.

## Project structure
```
yahya_clinic/
  app.py                  Backend: Flask server + REST API + booking rules
  requirements.txt        Python packages (Flask)
  database/
    schema.sql            DATABASE design: tables, keys, unique-slot index
    db.py                 Database connection + first-run sample data
    clinic.db             SQLite database file (created automatically on first run)
  templates/
    index.html            FRONTEND page (HTML)
  static/
    css/style.css         DESIGN: colours (CSS variables), layout, light/dark/high-contrast
    js/api.js             Frontend -> backend API calls
    js/app.js             User interface logic (pages, forms, buttons)
```

## How to run
1. Install Python 3.9 or newer.
2. Open a terminal in this folder and run:
   ```
   pip install -r requirements.txt
   python app.py
   ```
3. Open http://127.0.0.1:5000 in Chrome, Edge or Firefox.

Admin login PIN (demo): **1234**

## Database tables (SQLite)
| Table | Purpose |
|---|---|
| doctors | Name, specialty, sitting days, start/end time, fee |
| doctor_leaves | Leave dates of each doctor (FK to doctors) |
| appointments | Bookings (FK to doctors); soft-delete column for Undo |
| settings | Hashed admin PIN, count of declined booking attempts |

A unique index allows only **one confirmed booking per doctor, date and time slot**, so double booking is impossible even if two patients click at the same moment.

To look inside the database: open `database/clinic.db` with **DB Browser for SQLite**, or run `sqlite3 database/clinic.db` and type `SELECT * FROM appointments;`.
To reset all data, stop the server and delete `database/clinic.db` (it is re-created with sample data).

## API (backend)
`GET /api/doctors` | `GET /api/appointments` | `POST /api/check` | `POST /api/appointments` | `POST /api/appointments/<id>/cancel` | `POST /api/appointments/<id>/restore` | `DELETE /api/appointments/<id>` (admin) | `PUT /api/doctors/<id>` (admin) | `POST|DELETE /api/doctors/<id>/leave` (admin) | `POST /api/login` | `POST /api/logout` | `GET /api/export.csv` (admin)

## HCI principles used
Consistency (same buttons and layout), visibility and feedback (3-step progress bar, toast messages, status badges), user control (Back/Edit buttons, Undo after cancel or delete), error prevention and recovery (disabled booked slots, confirmations, nearest free slot suggestion, clear error messages), simplicity (pick the problem and the doctor is chosen), accessibility (text size buttons, high contrast mode, keyboard focus, skip link, labelled fields, light and dark themes) and effective navigation (side menu with current page highlighted).
