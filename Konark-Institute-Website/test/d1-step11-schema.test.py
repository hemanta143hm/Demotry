import sqlite3, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
db=sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
for f in sorted((root/'migrations').glob('*.sql')):
    try: db.executescript(f.read_text())
    except Exception as e: raise RuntimeError(f'{f.name}: {e}')
for table in ('d1_study_material','d1_library_book','d1_library_transaction'):
    assert db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",(table,)).fetchone(), table
for name in ('ix_d1_study_material_student_catalog','ix_d1_study_material_faculty_catalog','ix_d1_study_material_drive_reference','ix_d1_library_transaction_member_status','ix_d1_library_transaction_overdue','ix_d1_library_book_catalog'):
    assert db.execute("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?",(name,)).fetchone(), name
assert not db.execute('PRAGMA foreign_key_check').fetchall()
print('D1 migrations 0001-0015, Step 11 indexes and foreign-key integrity pass.')
