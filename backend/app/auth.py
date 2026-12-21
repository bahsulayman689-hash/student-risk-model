"""Users, roles, password hashing (scrypt), JWT tokens, login throttling and an audit trail. SQLite + stdlib only."""
import hashlib, hmac, secrets, sqlite3, time, threading
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app import config

ROLES = ("student", "teacher", "counselor", "admin")
_SECRET = config.SECRET_KEY or secrets.token_urlsafe(48)  # random per start if unset: tokens die on restart
if not config.SECRET_KEY:
    print("WARNING: SECRET_KEY not set. Using a temporary key; set SECRET_KEY before real use.")
bearer = HTTPBearer(auto_error=False)
_fails: dict[str, list[float]] = {}
_lock = threading.Lock()


def _db():
    config.AUTH_DB.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(config.AUTH_DB); c.row_factory = sqlite3.Row
    return c


def init():
    with _db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, staff_id TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL, role TEXT NOT NULL, password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL, student_id TEXT, student_phone TEXT NOT NULL DEFAULT '',
          guardian_name TEXT NOT NULL DEFAULT '', guardian_email TEXT NOT NULL DEFAULT '',
          guardian_phone TEXT NOT NULL DEFAULT '');
        CREATE TABLE IF NOT EXISTS student_reports(
          id INTEGER PRIMARY KEY, sender_id INTEGER NOT NULL, student_name TEXT NOT NULL, student_id TEXT NOT NULL,
          student_email TEXT NOT NULL, student_phone TEXT NOT NULL, guardian_name TEXT NOT NULL,
          guardian_email TEXT NOT NULL, guardian_phone TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts TEXT NOT NULL, user_id INTEGER, actor TEXT, action TEXT NOT NULL, detail TEXT);""")
        columns = {row["name"] for row in c.execute("PRAGMA table_info(users)")}
        if "student_id" not in columns:
            c.execute("ALTER TABLE users ADD COLUMN student_id TEXT")
        for column in ("student_phone", "guardian_name", "guardian_email", "guardian_phone"):
            if column not in columns:
                c.execute(f"ALTER TABLE users ADD COLUMN {column} TEXT NOT NULL DEFAULT ''")
        c.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_student_id_unique ON users(student_id) WHERE student_id IS NOT NULL")
        if c.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0 and config.BOOTSTRAP_ADMIN_EMAIL and config.BOOTSTRAP_ADMIN_PASSWORD:
            create_user(config.BOOTSTRAP_ADMIN_EMAIL, config.BOOTSTRAP_ADMIN_ID, "Administrator", "admin", config.BOOTSTRAP_ADMIN_PASSWORD)


# ---------- passwords ----------
def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    h = hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${h.hex()}"


def verify_password(pw: str, stored: str) -> bool:
    try:
        _, salt, h = stored.split("$")
        got = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(got.hex(), h)
    except Exception:
        return False


_DUMMY = hash_password("dummy-password-for-timing")


def check_password_policy(pw: str):
    if len(pw) < 10:
        raise HTTPException(400, "Password must be at least 10 characters")


# ---------- users ----------
def create_user(email: str, staff_id: str, name: str, role: str, password: str, student_id: str | None = None) -> dict:
    if role not in ROLES:
        raise HTTPException(400, f"Role must be one of {ROLES}")
    student_id = student_id.strip() if student_id else None
    if role == "student" and not student_id:
        raise HTTPException(400, "A student ID is required for student accounts")
    if role != "student" and student_id:
        raise HTTPException(400, "Only student accounts can be linked to a student ID")
    if role == "student":
        staff_id = student_id
    check_password_policy(password)
    try:
        with _db() as c:
            cur = c.execute("INSERT INTO users(email,staff_id,name,role,password_hash,created_at,student_id) VALUES(?,?,?,?,?,?,?)",
                            (email.strip().lower(), staff_id.strip(), name.strip(), role, hash_password(password), datetime.now(timezone.utc).isoformat(), student_id))
            uid = cur.lastrowid
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Email, school ID, or student ID already in use")
    return get_user(uid)  # after commit


def public(row) -> dict:
    d = {k: row[k] for k in ("id", "email", "staff_id", "name", "role", "active", "created_at", "student_id")}
    d["active"] = bool(d["active"])
    d["can_see_wellbeing"] = row["role"] in ("counselor", "admin") or (row["role"] == "teacher" and config.TEACHERS_SEE_WELLBEING)
    return d


def get_user(uid: int):
    with _db() as c:
        r = c.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    return public(r) if r else None


def list_users():
    with _db() as c:
        return [public(r) for r in c.execute("SELECT * FROM users ORDER BY id")]


def student_profile(uid: int) -> dict | None:
    with _db() as c:
        row = c.execute(
            "SELECT student_phone, guardian_name, guardian_email, guardian_phone FROM users WHERE id=? AND role='student'",
            (uid,),
        ).fetchone()
    return dict(row) if row else None


def update_student_profile(uid: int, profile: dict) -> dict | None:
    with _db() as c:
        c.execute(
            """UPDATE users SET student_phone=?, guardian_name=?, guardian_email=?, guardian_phone=?
               WHERE id=? AND role='student'""",
            (
                profile["student_phone"], profile["guardian_name"], profile["guardian_email"],
                profile["guardian_phone"], uid,
            ),
        )
    return student_profile(uid)


def create_student_report(sender_id: int, report: dict) -> dict:
    created_at = datetime.now(timezone.utc).isoformat()
    with _db() as c:
        cursor = c.execute(
            """INSERT INTO student_reports(
              sender_id, student_name, student_id, student_email, student_phone,
              guardian_name, guardian_email, guardian_phone, note, created_at
            ) VALUES(?,?,?,?,?,?,?,?,?,?)""",
            (
                sender_id, report["student_name"], report["student_id"], report["student_email"],
                report["student_phone"], report["guardian_name"], report["guardian_email"],
                report["guardian_phone"], report["note"], created_at,
            ),
        )
        report_id = cursor.lastrowid
    return {"id": report_id, "created_at": created_at}


def list_student_reports() -> list[dict]:
    with _db() as c:
        rows = c.execute(
            """SELECT r.id, r.student_name, r.student_id, r.student_email, r.student_phone,
                      r.guardian_name, r.guardian_email, r.guardian_phone, r.note, r.created_at,
                      u.name AS sender_name, u.email AS sender_email
               FROM student_reports r JOIN users u ON u.id=r.sender_id
               ORDER BY r.id DESC"""
        ).fetchall()
    return [dict(row) for row in rows]


def list_student_report_notifications() -> list[dict]:
    with _db() as c:
        rows = c.execute(
            "SELECT id, created_at FROM student_reports ORDER BY id DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def set_active(uid: int, active: bool):
    with _db() as c:
        c.execute("UPDATE users SET active=? WHERE id=?", (int(active), uid))


def set_password(uid: int, pw: str):
    check_password_policy(pw)
    with _db() as c:
        c.execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(pw), uid))


# ---------- login ----------
def login(identifier: str, password: str) -> tuple[str, dict]:
    ident = identifier.strip().lower()
    now = time.time()
    with _lock:
        recent = [t for t in _fails.get(ident, []) if now - t < config.LOCK_MINUTES * 60]
        _fails[ident] = recent
        if len(recent) >= config.MAX_FAILS:
            raise HTTPException(429, f"Too many failed attempts. Try again in {config.LOCK_MINUTES} minutes.")
    with _db() as c:  # email OR school ID
        row = c.execute("SELECT * FROM users WHERE lower(email)=? OR lower(staff_id)=?", (ident, ident)).fetchone()
    ok = verify_password(password, row["password_hash"] if row else _DUMMY) and row is not None and row["active"]
    if not ok:
        with _lock:
            _fails.setdefault(ident, []).append(now)
        audit(None, ident, "login_failed")
        raise HTTPException(401, "Wrong email/ID or password")
    with _lock:
        _fails.pop(ident, None)
    token = jwt.encode({"sub": str(row["id"]), "role": row["role"], "exp": datetime.now(timezone.utc) + timedelta(hours=config.TOKEN_HOURS)}, _SECRET, algorithm="HS256")
    audit(row["id"], row["email"], "login")
    return token, public(row)


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if not creds:
        raise HTTPException(401, "Not signed in")
    try:
        payload = jwt.decode(creds.credentials, _SECRET, algorithms=["HS256"])
        user = get_user(int(payload["sub"]))
    except Exception:
        raise HTTPException(401, "Session expired, please sign in again")
    if not user or not user["active"]:
        raise HTTPException(401, "Account disabled")
    return user


def require(*roles: str):
    def dep(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "You do not have permission to do this")
        return user
    return dep


# ---------- audit ----------
def audit(user_id, actor, action, detail=""):
    with _db() as c:
        c.execute("INSERT INTO audit(ts,user_id,actor,action,detail) VALUES(?,?,?,?,?)", (datetime.now(timezone.utc).isoformat(), user_id, actor, action, detail[:300]))


def recent_audit(n=100):
    with _db() as c:
        return [dict(r) for r in c.execute("SELECT ts,actor,action,detail FROM audit ORDER BY id DESC LIMIT ?", (min(n, 500),))]
