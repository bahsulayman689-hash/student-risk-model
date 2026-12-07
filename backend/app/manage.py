"""CLI: python -m app.manage create --email a@school.edu --staff-id T001 --name "Ms Jallow" --role teacher --password '...'"""
import argparse
from app import auth

ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest="cmd", required=True)
c = sub.add_parser("create")
for a in ("email", "staff-id", "name", "role", "password"):
    c.add_argument(f"--{a}", required=True)
a = ap.parse_args(); auth.init()
u = auth.create_user(a.email, a.staff_id, a.name, a.role, a.password)
print("created", u["email"], u["role"])
