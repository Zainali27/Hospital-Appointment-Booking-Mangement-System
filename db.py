"""SQLite connection helpers and first-run seed data."""
import os
import sqlite3
from datetime import datetime, timedelta

from flask import g
from werkzeug.security import generate_password_hash

BASE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE, "clinic.db")


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def close_db(_err=None):
    con = g.pop("db", None)
    if con is not None:
        con.close()


def init_db():
    con = sqlite3.connect(DB_PATH)
    with open(os.path.join(BASE, "schema.sql"), encoding="utf-8") as f:
        con.executescript(f.read())
    if con.execute("SELECT COUNT(*) FROM doctors").fetchone()[0] == 0:
        seed(con)
    con.commit()
    con.close()


def seed(con):
    docs = [
        (1, "Dr. Ahmed", "Surgeon", "1,2,3,4,5", "08:00", "10:00", 2000),
        (2, "Dr. Sara", "Dentist", "1,2,3,4,5,6", "17:00", "22:00", 1500),
        (3, "Dr. Ali", "Child Specialist", "2,4,6", "14:00", "18:00", 1200),
        (4, "Dr. Hina", "Eye Specialist", "1,3,5", "10:00", "14:00", 1800),
        (5, "Dr. Usman", "General Physician", "0,1,2,3,4,5,6", "09:00", "21:00", 1000),
        (6, "Dr. Zainab", "Dentist", "1,3,5", "09:00", "13:00", 1400),
    ]
    con.executemany("INSERT INTO doctors VALUES (?,?,?,?,?,?,?)", docs)
    day = lambda n: (datetime.now() + timedelta(days=n)).strftime("%Y-%m-%d")
    appts = [
        (1, day(1), 480, "Bilal Khan", "03001234567", 34, "Back pain"),
        (1, day(1), 510, "Nida Aslam", "03121234567", 28, "Check-up"),
        (2, day(1), 1020, "Hamza Ali", "03331234567", 22, "Toothache"),
        (5, day(0), 1200, "Sadia Noor", "03451234567", 41, "Fever"),
    ]
    con.executemany(
        "INSERT INTO appointments (doctor_id,appt_date,slot_minute,patient_name,phone,age,reason,owner) "
        "VALUES (?,?,?,?,?,?,?,'seed')", appts)
    con.execute("INSERT INTO settings VALUES ('admin_pin_hash', ?)", (generate_password_hash("1234"),))
    con.execute("INSERT INTO settings VALUES ('declined_count', '0')")


def init_app(app):
    app.teardown_appcontext(close_db)
    init_db()
