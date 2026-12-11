"""Yahya Hospital - Appointment Booking: Flask backend (REST API + page)."""
import csv
import io
import os
import sqlite3
import uuid
from datetime import datetime
from functools import wraps

from flask import Flask, Response, jsonify, render_template, request, session
from werkzeug.security import check_password_hash

from database import db

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "change-this-secret-key")
db.init_app(app)

DF = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]


# ---------- small helpers ----------
def tm(s):
    a, b = s.split(":")
    return int(a) * 60 + int(b)


def fmt(m):
    h = m // 60
    return f"{(h % 12) or 12:02d}:{m % 60:02d} {'PM' if h >= 12 else 'AM'}"


def day_of(s):
    return (datetime.strptime(s, "%Y-%m-%d").weekday() + 1) % 7  # Sunday = 0


def today():
    return datetime.now().strftime("%Y-%m-%d")


def now_min():
    n = datetime.now()
    return n.hour * 60 + n.minute


def ref(i):
    return f"A-{1000 + i}"


def unref(s):
    try:
        return int(str(s).split("-")[1]) - 1000
    except (IndexError, ValueError):
        return -1


def pid():
    if "pid" not in session:
        session["pid"] = uuid.uuid4().hex
    return session["pid"]


def is_admin():
    return session.get("role") == "admin"


def admin_only(fn):
    @wraps(fn)
    def w(*a, **k):
        if not is_admin():
            return jsonify(ok=False, msg="Admin login required."), 403
        return fn(*a, **k)
    return w


def doc_dict(con, r):
    leaves = [x["leave_date"] for x in con.execute(
        "SELECT leave_date FROM doctor_leaves WHERE doctor_id=? ORDER BY leave_date", (r["id"],))]
    return {"id": r["id"], "name": r["name"], "spec": r["specialty"],
            "days": [int(x) for x in r["days"].split(",")], "start": r["start_time"],
            "end": r["end_time"], "fee": r["fee"], "leave": leaves}


def get_doc(con, i):
    r = con.execute("SELECT * FROM doctors WHERE id=?", (i,)).fetchone()
    return doc_dict(con, r) if r else None


def booked(con, doc_id, date, m):
    return con.execute(
        "SELECT 1 FROM appointments WHERE doctor_id=? AND appt_date=? AND slot_minute=? "
        "AND status='Confirmed' AND deleted=0", (doc_id, date, m)).fetchone() is not None


def days_txt(d):
    return "Every day" if len(d["days"]) == 7 else ", ".join(DN[x] for x in d["days"])


def suggest(con, d, date, m):
    best = None
    for s in range(tm(d["start"]), tm(d["end"]), 30):
        if booked(con, d["id"], date, s) or (date == today() and s <= now_min()):
            continue
        if best is None or abs(s - (m or 0)) < abs(best - (m or 0)):
            best = s
    return best


def validate(con, d, date, m):
    """Single source of truth for booking rules. Returns None if OK, else a dict with msg (+ sug)."""
    if not date:
        return {"msg": "Please choose a date."}
    if date < today():
        return {"msg": "This date has already passed. Please choose today or a later date."}
    if date in d["leave"]:
        return {"msg": f"{d['name']} is on leave on this date. Please choose another date."}
    dy = day_of(date)
    if dy not in d["days"]:
        return {"msg": f"{d['name']} does not sit on {DF[dy]}. Available days: {days_txt(d)}."}
    if m is None:
        return {"msg": "Please choose a time."}
    if m < tm(d["start"]) or m >= tm(d["end"]):
        return {"msg": f"{d['name']} sits only from {fmt(tm(d['start']))} to {fmt(tm(d['end']))}. "
                       "Please choose a time in this range.", "sug": suggest(con, d, date, m)}
    if date == today() and m <= now_min():
        return {"msg": "This time has already passed today.", "sug": suggest(con, d, date, m)}
    if booked(con, d["id"], date, m):
        return {"msg": "This slot is already booked.", "sug": suggest(con, d, date, m)}
    return None


def count_declined(con):
    con.execute("UPDATE settings SET value = CAST(value AS INTEGER) + 1 WHERE key='declined_count'")
    con.commit()


def to_minutes(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


def appt_dict(r):
    mine = r["owner"] == pid()
    full = mine or is_admin()
    return {"id": ref(r["id"]), "doc": r["doctor_id"], "date": r["appt_date"], "time": r["slot_minute"],
            "name": r["patient_name"] if full else "Booked", "phone": r["phone"] if full else "",
            "age": r["age"] if full else "", "reason": r["reason"] if full else "",
            "st": r["status"], "owner": "me" if mine else "other"}


# ---------- page ----------
@app.route("/")
def index():
    pid()
    return render_template("index.html")


# ---------- session ----------
@app.get("/api/me")
def me():
    con = db.get_db()
    declined = 0
    if is_admin():
        declined = int(con.execute("SELECT value FROM settings WHERE key='declined_count'").fetchone()[0])
    return jsonify(ok=True, role="admin" if is_admin() else "patient", declined=declined)


@app.post("/api/login")
def login():
    pin = str((request.get_json(silent=True) or {}).get("pin", ""))
    h = db.get_db().execute("SELECT value FROM settings WHERE key='admin_pin_hash'").fetchone()[0]
    if check_password_hash(h, pin):
        session["role"] = "admin"
        return jsonify(ok=True)
    return jsonify(ok=False, msg="Wrong PIN. For this demo, use 1234."), 401


@app.post("/api/logout")
def logout():
    session.pop("role", None)
    return jsonify(ok=True)


# ---------- doctors ----------
@app.get("/api/doctors")
def doctors():
    con = db.get_db()
    return jsonify(ok=True, docs=[doc_dict(con, r) for r in con.execute("SELECT * FROM doctors ORDER BY id")])


@app.put("/api/doctors/<int:did>")
@admin_only
def set_hours(did):
    j = request.get_json(silent=True) or {}
    s, e = j.get("start", ""), j.get("end", "")
    try:
        if tm(s) >= tm(e):
            raise ValueError
    except ValueError:
        return jsonify(ok=False, msg="End time must be after start time."), 400
    con = db.get_db()
    con.execute("UPDATE doctors SET start_time=?, end_time=? WHERE id=?", (s, e, did))
    con.commit()
    return jsonify(ok=True)


@app.post("/api/doctors/<int:did>/leave")
@admin_only
def add_leave(did):
    d = (request.get_json(silent=True) or {}).get("date", "")
    if not d:
        return jsonify(ok=False, msg="Choose a leave date first."), 400
    con = db.get_db()
    con.execute("INSERT OR IGNORE INTO doctor_leaves (doctor_id, leave_date) VALUES (?,?)", (did, d))
    con.commit()
    return jsonify(ok=True)


@app.delete("/api/doctors/<int:did>/leave")
@admin_only
def clear_leave(did):
    con = db.get_db()
    con.execute("DELETE FROM doctor_leaves WHERE doctor_id=?", (did,))
    con.commit()
    return jsonify(ok=True)


# ---------- appointments ----------
@app.get("/api/appointments")
def appointments():
    rows = db.get_db().execute("SELECT * FROM appointments WHERE deleted=0 ORDER BY id").fetchall()
    return jsonify(ok=True, appts=[appt_dict(r) for r in rows])


@app.post("/api/check")
def check():
    j = request.get_json(silent=True) or {}
    con = db.get_db()
    d = get_doc(con, to_minutes(j.get("doc")) or -1)
    if not d:
        return jsonify(ok=False, msg="Please select a doctor first.")
    r = validate(con, d, j.get("date"), to_minutes(j.get("time")))
    if r:
        count_declined(con)
        return jsonify(ok=False, **r)
    return jsonify(ok=True)


@app.post("/api/appointments")
def book():
    j = request.get_json(silent=True) or {}
    con = db.get_db()
    d = get_doc(con, to_minutes(j.get("doc")) or -1)
    if not d:
        return jsonify(ok=False, msg="Please select a doctor first.")
    m = to_minutes(j.get("time"))
    r = validate(con, d, j.get("date"), m)
    if r:
        count_declined(con)
        return jsonify(ok=False, **r)
    name, phone, reason = str(j.get("name", "")).strip(), str(j.get("phone", "")).strip(), str(j.get("reason", "")).strip()
    age = to_minutes(j.get("age"))
    errs = {}
    if len(name) < 3:
        errs["name"] = "Enter the patient’s full name (at least 3 letters)."
    if not (len(phone) == 11 and phone.startswith("03") and phone.isdigit()):
        errs["phone"] = "Enter an 11-digit number starting with 03, like 03001234567."
    if age is None or not 1 <= age <= 110:
        errs["age"] = "Enter an age between 1 and 110."
    if len(reason) < 3:
        errs["reason"] = "Briefly describe the reason for the visit."
    if errs:
        return jsonify(ok=False, errs=errs, msg="Please correct the highlighted fields.")
    try:
        cur = con.execute(
            "INSERT INTO appointments (doctor_id,appt_date,slot_minute,patient_name,phone,age,reason,owner) "
            "VALUES (?,?,?,?,?,?,?,?)", (d["id"], j["date"], m, name, phone, age, reason, pid()))
        con.commit()
    except sqlite3.IntegrityError:  # someone booked the same slot a moment earlier
        return jsonify(ok=False, msg="This slot is already booked.", sug=suggest(con, d, j["date"], m))
    row = con.execute("SELECT * FROM appointments WHERE id=?", (cur.lastrowid,)).fetchone()
    return jsonify(ok=True, appt=appt_dict(row))


def own_or_admin(row):
    return row is not None and (is_admin() or row["owner"] == pid())


@app.post("/api/appointments/<aid>/cancel")
def cancel(aid):
    con = db.get_db()
    row = con.execute("SELECT * FROM appointments WHERE id=? AND deleted=0", (unref(aid),)).fetchone()
    if not own_or_admin(row):
        return jsonify(ok=False, msg="Appointment not found."), 404
    con.execute("UPDATE appointments SET status='Cancelled' WHERE id=?", (row["id"],))
    con.commit()
    return jsonify(ok=True)


@app.post("/api/appointments/<aid>/restore")
def restore(aid):
    mode = (request.get_json(silent=True) or {}).get("mode", "cancel")
    con = db.get_db()
    row = con.execute("SELECT * FROM appointments WHERE id=?", (unref(aid),)).fetchone()
    if not own_or_admin(row) or (mode == "delete" and not is_admin()):
        return jsonify(ok=False, msg="Appointment not found."), 404
    try:
        if mode == "delete":
            con.execute("UPDATE appointments SET deleted=0 WHERE id=?", (row["id"],))
        else:
            con.execute("UPDATE appointments SET status='Confirmed' WHERE id=?", (row["id"],))
        con.commit()
    except sqlite3.IntegrityError:
        return jsonify(ok=False, msg="Cannot undo: the slot was taken.")
    return jsonify(ok=True)


@app.delete("/api/appointments/<aid>")
@admin_only
def delete(aid):
    con = db.get_db()
    con.execute("UPDATE appointments SET deleted=1 WHERE id=?", (unref(aid),))
    con.commit()
    return jsonify(ok=True)


@app.get("/api/export.csv")
@admin_only
def export():
    rows = db.get_db().execute(
        "SELECT a.*, d.name AS doc FROM appointments a JOIN doctors d ON d.id=a.doctor_id "
        "WHERE a.deleted=0 ORDER BY a.id").fetchall()
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(["ID", "Patient", "Age", "Phone", "Reason", "Doctor", "Date", "Time", "Status"])
    for r in rows:
        w.writerow([ref(r["id"]), r["patient_name"], r["age"], r["phone"], r["reason"], r["doc"],
                    r["appt_date"], fmt(r["slot_minute"]), r["status"]])
    return Response(out.getvalue(), mimetype="text/csv",
                    headers={"Content-Disposition": "attachment; filename=appointments.csv"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
