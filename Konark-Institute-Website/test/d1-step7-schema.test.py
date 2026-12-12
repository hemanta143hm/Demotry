import sqlite3, glob, os
ROOT=os.path.dirname(os.path.dirname(__file__))
con=sqlite3.connect(':memory:');con.execute('PRAGMA foreign_keys=ON')
for path in sorted(glob.glob(os.path.join(ROOT,'migrations','*.sql'))):
    con.executescript(open(path,encoding='utf-8').read())
cols={r[1]:r for r in con.execute('PRAGMA table_info(d1_assignment_submission)')}
assert {'id','assignment_id','student_id','user_id','faculty_id','attempt','storage_reference','storage_provider','file_size','mime_type','text_response','external_link','marks','feedback','evaluated_by'} <= set(cols)
sql=con.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='d1_assignment_submission'").fetchone()[0]
assert 'GOOGLE_DRIVE' in sql
assert con.execute('PRAGMA foreign_key_check').fetchall()==[]
idx={r[1] for r in con.execute('PRAGMA index_list(d1_assignment_submission)')}
assert 'ux_d1_assignment_submission_assignment_student_attempt' in idx
assert 'ix_d1_assignment_submission_faculty_status' in idx
print('D1 migrations 0001–0013 assignment/submission schema: PASS')
