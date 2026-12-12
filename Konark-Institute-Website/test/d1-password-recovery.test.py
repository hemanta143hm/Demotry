import pathlib, sqlite3
ROOT = pathlib.Path(__file__).resolve().parents[1]
db = sqlite3.connect(':memory:')
db.execute('PRAGMA foreign_keys=ON')
for migration in sorted((ROOT/'migrations').glob('*.sql')):
    db.executescript(migration.read_text())
# Create test user rows for each supported role.
for role, uid in [('STUDENT','S-1'),('TEACHER','T-1'),('OWNER','O-1')]:
    db.execute('INSERT INTO d1_user (id,user_id,name,email,password_hash,role,status) VALUES (?,?,?,?,?,?,?)',
               (uid,uid,uid,uid.lower()+'@example.test','bcrypt-hash',role,'ACTIVE'))
# Reset tokens are restricted to Student/Teacher and unique by hash.
db.execute("INSERT INTO kist_password_reset_tokens (id,user_id,email,role,token_hash,expires_at) VALUES ('r1','S-1','s-1@example.test','STUDENT','hash1','2099-01-01T00:00:00.000Z')")
try:
    db.execute("INSERT INTO kist_password_reset_tokens (id,user_id,email,role,token_hash,expires_at) VALUES ('r2','O-1','o-1@example.test','OWNER','hash2','2099-01-01T00:00:00.000Z')")
    raise AssertionError('Owner must not be eligible for student/faculty reset tokens')
except sqlite3.IntegrityError:
    pass
# Single-use recovery token hash is unique.
db.execute("INSERT INTO owner_recovery_uses (id,token_hash,owner_user_id,used_at) VALUES ('u1','secret-hash','O-1','2026-12-12T00:00:00Z')")
try:
    db.execute("INSERT INTO owner_recovery_uses (id,token_hash,owner_user_id,used_at) VALUES ('u2','secret-hash','O-1','2026-12-12T00:01:00Z')")
    raise AssertionError('Owner recovery token must be single-use')
except sqlite3.IntegrityError:
    pass
assert not db.execute('PRAGMA foreign_key_check').fetchall()
print('PASS migrations 0001–0009')
print('PASS student reset token schema')
print('PASS owner excluded from student/faculty reset')
print('PASS owner recovery token single-use constraint')
print('PASS foreign-key check')
