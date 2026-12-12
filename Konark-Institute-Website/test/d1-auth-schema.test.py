import sqlite3, pathlib, tempfile
root=pathlib.Path(__file__).resolve().parents[1]
con=sqlite3.connect(':memory:')
con.execute('PRAGMA foreign_keys=ON')
for f in sorted((root/'migrations').glob('000[1-8]_*.sql')):
    con.executescript(f.read_text())
print('PASS: migrations 0001-0008 execute in order')
tables={r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
assert {'d1_user','auth_sessions','auth_security_events','login_attempts'} <= tables
cols={r[1] for r in con.execute('PRAGMA table_info(auth_sessions)')}
assert {'id','user_id','token_id','expires_at','revoked_at','ip_address','user_agent'} <= cols
con.execute("INSERT INTO d1_user (id,user_id,name,email,password_hash,role,status) VALUES ('u1','KIST-TCH-1','Test Faculty','faculty@example.test','hash','TEACHER','ACTIVE')")
con.execute("INSERT INTO auth_sessions (id,user_id,token_id,expires_at) VALUES ('s1','u1','j1','2099-01-01T00:00:00.000Z')")
assert con.execute("SELECT count(*) FROM auth_sessions WHERE user_id='u1' AND revoked_at IS NULL").fetchone()[0] == 1
con.execute("UPDATE auth_sessions SET revoked_at='2026-01-01T00:00:00Z' WHERE id='s1'")
assert con.execute("SELECT count(*) FROM auth_sessions WHERE id='s1' AND revoked_at IS NULL").fetchone()[0] == 0
try:
    con.execute("INSERT INTO auth_sessions (id,user_id,token_id,expires_at) VALUES ('s2','missing','j2','2099-01-01')")
    raise AssertionError('foreign key did not reject missing user')
except sqlite3.IntegrityError:
    pass
print('PASS: session persistence, revocation and foreign-key enforcement')
