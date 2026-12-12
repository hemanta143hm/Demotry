"""Local SQLite validation for the Cloudflare D1 model schema migrations."""
from pathlib import Path
import csv
import sqlite3

ROOT = Path(__file__).resolve().parents[1]
MIGRATIONS = ROOT / "migrations"

conn = sqlite3.connect(":memory:")
conn.execute("PRAGMA foreign_keys = ON")
for migration in sorted(MIGRATIONS.glob("*.sql")):
    if migration.name > "0007_normalized_model_schema.sql":
        continue
    conn.executescript(migration.read_text(encoding="utf-8"))

model_tables = conn.execute(
    "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'd1_%' ORDER BY name"
).fetchall()
assert len(model_tables) == 46, f"Expected 46 model tables, found {len(model_tables)}"

with (ROOT / "D1_MODEL_FIELD_MAPPING.csv").open(encoding="utf-8", newline="") as handle:
    field_rows = list(csv.DictReader(handle))
assert len(field_rows) == 733, f"Expected 733 field mappings, found {len(field_rows)}"

fk_errors = conn.execute("PRAGMA foreign_key_check").fetchall()
assert not fk_errors, f"Foreign key schema errors: {fk_errors[:5]}"

# Confirm JSON columns reject malformed JSON (admission address is a nested object).
try:
    conn.execute(
        "INSERT INTO d1_admission_application "
        "(id, application_id, full_name, email, phone, program, branch, address) "
        "VALUES ('test-1','APP-1','Test User','test@example.invalid','0000000000','B.Tech','CSE','not-json')"
    )
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("JSON validation check did not reject malformed address JSON")

# Confirm required fields are enforced.
try:
    conn.execute("INSERT INTO d1_academic_year (id) VALUES ('missing-required-fields')")
except sqlite3.IntegrityError:
    pass
else:
    raise AssertionError("Required-field constraints were not enforced")

print("PASS: migrations 0001-0007 execute in order")
print(f"PASS: {len(model_tables)} normalized model tables created")
print(f"PASS: {len(field_rows)} Mongoose-to-D1 field mappings recorded")
print("PASS: foreign-key declarations are structurally valid")
print("PASS: nested JSON validation rejects malformed JSON")
print("PASS: required-field constraints are enforced")
