import sqlite3, pathlib
root=pathlib.Path(__file__).resolve().parents[1]
con=sqlite3.connect(':memory:')
con.execute('PRAGMA foreign_keys=ON')
for p in sorted((root/'migrations').glob('*.sql')):
    con.executescript(p.read_text())
for table in ('d1_project','d1_internship'):
    cols={r[1] for r in con.execute(f'PRAGMA table_info({table})')}
    assert 'student_id' in cols and 'status' in cols
for idx in ('ix_d1_project_student_status_created','ix_d1_project_mentor_review_created','ix_d1_internship_student_status_created','ix_d1_internship_verification_created'):
    assert con.execute("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?",(idx,)).fetchone(), idx
assert not con.execute('PRAGMA foreign_key_check').fetchall()
print('Step 8 migrations 0001-0014 apply; project/internship indexes and foreign keys pass.')
