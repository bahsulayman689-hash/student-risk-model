import sqlite3

from tests.conftest import PW

WELL = {"stress_level_scale": 10, "burnout_score": 10, "anxiety_score": 10, "depression_score": 10}


def test_login_by_email_and_by_school_id(anon):
    for ident in ("teacher@school.test", "TEACHER@SCHOOL.TEST", "T001", "t001"):
        r = anon.post("/auth/login", json={"identifier": ident, "password": PW})
        assert r.status_code == 200 and r.json()["user"]["role"] == "teacher"


def test_wrong_password_and_unknown_user(anon):
    assert anon.post("/auth/login", json={"identifier": "T001", "password": "nope-nope-nope"}).status_code == 401
    assert anon.post("/auth/login", json={"identifier": "ghost", "password": PW}).status_code == 401


def test_lockout_after_repeated_failures(anon):
    for _ in range(5):
        anon.post("/auth/login", json={"identifier": "lock@school.test", "password": "x"})
    assert anon.post("/auth/login", json={"identifier": "lock@school.test", "password": "x"}).status_code == 429


def test_protected_routes_need_login(anon):
    for method, path in [("post", "/predict"), ("post", "/recommend"), ("get", "/model"), ("get", "/monitoring"), ("get", "/log/recent"), ("get", "/student/me")]:
        assert getattr(anon, method)(path, **({"json": {}} if method == "post" else {})).status_code == 401
    assert anon.get("/health").status_code == 200
    assert anon.post("/predict", json={}, headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_teacher_cannot_use_admin_endpoints(teacher):
    assert teacher.get("/monitoring").status_code == 403
    assert teacher.post("/retrain").status_code == 403
    assert teacher.get("/admin/users").status_code == 403
    assert teacher.post("/admin/users", json={"name": "x", "email": "x@s.t", "staff_id": "X", "role": "admin", "password": PW}).status_code == 403


def test_teacher_wellbeing_is_hidden_and_ignored(teacher, counselor):
    base = teacher.post("/predict?log=false", json={"attendance_rate": 60}).json()["probability"]
    with_wb = teacher.post("/predict?log=false", json={"attendance_rate": 60, **WELL}).json()
    assert with_wb["probability"] == base  # wellbeing values are ignored for teachers
    assert not any(c["feature"] in WELL for c in with_wb["explanation"])
    feats = {f["group"] for f in teacher.get("/model").json()["features"]}
    assert "Wellbeing" not in feats
    assert "Wellbeing" in {f["group"] for f in counselor.get("/model").json()["features"]}
    assert counselor.post("/predict?log=false", json={"attendance_rate": 60, **WELL}).json()["probability"] != base


def test_teachers_only_see_and_label_their_own_predictions(teacher, teacher2, counselor):
    pid = teacher.post("/predict", json={"attendance_rate": 50}).json()["prediction_id"]
    assert any(r["prediction_id"] == pid for r in teacher.get("/log/recent?n=200").json())
    assert not any(r["prediction_id"] == pid for r in teacher2.get("/log/recent?n=200").json())
    assert teacher2.post("/feedback", json={"prediction_id": pid, "actual": 1}).status_code == 404
    assert teacher.post("/feedback", json={"prediction_id": pid, "actual": 1}).status_code == 200
    assert any(r["prediction_id"] == pid for r in counselor.get("/log/recent?n=200").json())


def test_admin_manages_users_and_audit(client, anon):
    r = client.post("/admin/users", json={"name": "New", "email": "new@school.test", "staff_id": "T777", "role": "teacher", "password": PW})
    assert r.status_code == 200
    uid = r.json()["id"]
    assert client.post("/admin/users", json={"name": "Dup", "email": "new@school.test", "staff_id": "T778", "role": "teacher", "password": PW}).status_code == 409
    assert client.post("/admin/users", json={"name": "Weak", "email": "w@school.test", "staff_id": "T779", "role": "teacher", "password": "short"}).status_code == 400
    assert anon.post("/auth/login", json={"identifier": "T777", "password": PW}).status_code == 200
    client.post(f"/admin/users/{uid}/active/0")
    assert anon.post("/auth/login", json={"identifier": "T777", "password": PW}).status_code == 401
    assert any(a["action"] == "user_created" for a in client.get("/admin/audit").json())


def test_change_password(app_):
    from tests.conftest import _login
    from app import auth
    auth.create_user("pw@school.test", "PW1", "Pw", "teacher", PW)
    cl = _login(app_, "PW1")
    assert cl.post("/auth/change-password", json={"current_password": "wrong-wrong-wrong", "new_password": "another-long-pass"}).status_code == 400
    assert cl.post("/auth/change-password", json={"current_password": PW, "new_password": "another-long-pass"}).status_code == 200
    _login(app_, "PW1", "another-long-pass")


def test_student_only_sees_own_risk_record(student):
    response = student.get("/student/me?student_id=student-0001")
    assert response.status_code == 200
    assert response.json()["student_id"] == "student-0000"
    assert set(response.json()) == {"student_id", "probability", "risk_band", "model_version"}
    assert student.get("/model").status_code == 403
    assert student.post("/predict", json={}).status_code == 403


def test_admin_must_link_student_accounts_to_a_record(client):
    response = client.post("/admin/users", json={
        "name": "Unlinked student",
        "email": "unlinked@school.test",
        "role": "student",
        "password": PW,
    })
    assert response.status_code == 400


def test_existing_auth_database_migrates_student_id_column(tmp_path, monkeypatch):
    from app import auth, config

    db_path = tmp_path / "existing-auth.db"
    with sqlite3.connect(db_path) as connection:
        connection.execute("""CREATE TABLE users(
            id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, staff_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL, role TEXT NOT NULL, password_hash TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
        )""")
        connection.execute(
            "INSERT INTO users(email, staff_id, name, role, password_hash, created_at) VALUES(?,?,?,?,?,?)",
            ("existing@school.test", "ADM1", "Admin", "admin", "existing-hash", "2026-01-01T00:00:00Z"),
        )
    monkeypatch.setattr(config, "AUTH_DB", db_path)

    auth.init()

    with sqlite3.connect(db_path) as connection:
        columns = {row[1] for row in connection.execute("PRAGMA table_info(users)")}
        user = connection.execute("SELECT email, student_id FROM users").fetchone()
    assert "student_id" in columns
    assert user == ("existing@school.test", None)
