import sqlite3, glob
conn=sqlite3.connect(':memory:')
conn.execute('PRAGMA foreign_keys=ON')
for migration in sorted(glob.glob('migrations/*.sql')):
    conn.executescript(open(migration,encoding='utf-8').read())
checks={
 'attendance unique index':'ux_d1_attendance_student_subject_section_year_sem_date',
 'marks attempt unique index':'ux_d1_marks_student_exam_subject_attempt',
 'attendance assignment/date index':'ix_d1_attendance_assignment_date_status',
 'exam schedule room/date index':'ix_d1_exam_schedule_room_date_status',
 'marks student/status index':'ix_d1_marks_student_status',
}
for label,name in checks.items():
    found=conn.execute("SELECT 1 FROM sqlite_master WHERE type='index' AND name=?",(name,)).fetchone()
    assert found, f'Missing {label}: {name}'
assert conn.execute('PRAGMA foreign_key_check').fetchall()==[]
print('PASS: migrations 0001–0012 apply in order')
print('PASS: Step 6 indexes and foreign-key integrity')
