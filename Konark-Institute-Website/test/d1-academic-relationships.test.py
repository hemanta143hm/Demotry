import sqlite3
from pathlib import Path
root=Path(__file__).resolve().parents[1]
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
for migration in sorted((root/'migrations').glob('*.sql')):
    db.executescript(migration.read_text())
for table in ['d1_department_programs','d1_curriculum_subjects']:
    assert db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",(table,)).fetchone(), table
fk=db.execute('PRAGMA foreign_key_check').fetchall()
assert not fk, fk
print('D1 academic relationship migration checks passed (migrations 0001–0010).')
