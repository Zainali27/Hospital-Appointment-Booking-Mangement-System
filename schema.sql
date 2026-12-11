-- Yahya Hospital: SQLite schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS doctors (
  id          INTEGER PRIMARY KEY,
  name        TEXT    NOT NULL,
  specialty   TEXT    NOT NULL,
  days        TEXT    NOT NULL,            -- sitting weekdays, 0=Sunday ... 6=Saturday, e.g. '1,2,3'
  start_time  TEXT    NOT NULL,            -- 'HH:MM'
  end_time    TEXT    NOT NULL,
  fee         INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS doctor_leaves (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  doctor_id   INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  leave_date  TEXT    NOT NULL,            -- 'YYYY-MM-DD'
  UNIQUE (doctor_id, leave_date)
);

CREATE TABLE IF NOT EXISTS appointments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,   -- shown to users as A-(1000+id)
  doctor_id     INTEGER NOT NULL REFERENCES doctors(id),
  appt_date     TEXT    NOT NULL,
  slot_minute   INTEGER NOT NULL,                    -- minutes after midnight
  patient_name  TEXT    NOT NULL,
  phone         TEXT    NOT NULL,
  age           INTEGER NOT NULL,
  reason        TEXT    NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed','Cancelled')),
  owner         TEXT    NOT NULL,                    -- browser session id of the patient who booked
  deleted       INTEGER NOT NULL DEFAULT 0,          -- soft delete (lets the admin undo)
  created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Error prevention at database level: one confirmed booking per doctor, date and slot.
CREATE UNIQUE INDEX IF NOT EXISTS ux_one_booking_per_slot
  ON appointments (doctor_id, appt_date, slot_minute)
  WHERE status = 'Confirmed' AND deleted = 0;

CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
