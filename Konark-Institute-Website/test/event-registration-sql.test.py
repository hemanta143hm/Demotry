import sqlite3
import unittest

class EventRegistrationTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript("""
        CREATE TABLE d1_campus_event (
          id TEXT PRIMARY KEY,
          event_id TEXT NOT NULL UNIQUE,
          status TEXT DEFAULT 'UPCOMING',
          registration_deadline TEXT NOT NULL,
          capacity REAL DEFAULT 100,
          registered_count REAL DEFAULT 0,
          updated_at TEXT
        );
        CREATE TABLE d1_event_registration (
          id TEXT PRIMARY KEY,
          registration_id TEXT NOT NULL UNIQUE,
          event_id TEXT NOT NULL,
          user_id TEXT NOT NULL,
          student_id TEXT,
          faculty_id TEXT,
          role TEXT,
          status TEXT DEFAULT 'REGISTERED',
          registered_at TEXT,
          created_at TEXT,
          updated_at TEXT,
          UNIQUE(event_id,user_id)
        );
        INSERT INTO d1_campus_event
        (id,event_id,status,registration_deadline,capacity,registered_count)
        VALUES ('e1','EVT1','UPCOMING','2099-12-31',1,0);
        """)

    def register(self, user, reg, stamp):
        before = self.db.total_changes
        self.db.execute("""
          INSERT INTO d1_event_registration
            (id,registration_id,event_id,user_id,student_id,faculty_id,role,
             status,registered_at,created_at,updated_at)
          SELECT ?,?,?,?,?,?,?,'REGISTERED',?,?,?
          FROM d1_campus_event e
          WHERE e.event_id=?
            AND e.status='UPCOMING'
            AND date(e.registration_deadline)>=date('now')
            AND COALESCE(e.registered_count,0)<COALESCE(e.capacity,0)
          ON CONFLICT(event_id,user_id) DO UPDATE SET
            registration_id=excluded.registration_id,
            status='REGISTERED',
            registered_at=excluded.registered_at,
            updated_at=excluded.updated_at
          WHERE d1_event_registration.status<>'REGISTERED'
            AND EXISTS (
              SELECT 1 FROM d1_campus_event e2
              WHERE e2.event_id=excluded.event_id
                AND e2.status='UPCOMING'
                AND date(e2.registration_deadline)>=date('now')
                AND COALESCE(e2.registered_count,0)<COALESCE(e2.capacity,0)
            )
        """, (reg,reg,'EVT1',user,'student-'+user,None,'STUDENT',
              stamp,stamp,stamp,'EVT1'))

        inserted = self.db.total_changes > before
        if inserted:
            self.db.execute("""
              UPDATE d1_campus_event
              SET registered_count=COALESCE(registered_count,0)+1,
                  updated_at=?
              WHERE event_id=?
                AND EXISTS (
                  SELECT 1 FROM d1_event_registration
                  WHERE event_id=? AND user_id=?
                    AND registration_id=? AND registered_at=?
                )
            """, (stamp,'EVT1','EVT1',user,reg,stamp))
        return inserted

    def test_first_registration_increments_count(self):
        self.assertTrue(self.register('u1','r1','2099-01-01T00:00:00Z'))
        self.assertEqual(self.db.execute(
            "SELECT registered_count FROM d1_campus_event"
        ).fetchone()[0], 1)

    def test_duplicate_active_registration_does_not_increment(self):
        self.assertTrue(self.register('u1','r1','2099-01-01T00:00:00Z'))
        self.assertFalse(self.register('u1','r2','2099-01-02T00:00:00Z'))
        self.assertEqual(self.db.execute(
            "SELECT registered_count FROM d1_campus_event"
        ).fetchone()[0], 1)

    def test_cancel_then_reregister(self):
        self.assertTrue(self.register('u1','r1','2099-01-01T00:00:00Z'))
        self.db.execute("""
          UPDATE d1_event_registration SET status='CANCELLED'
          WHERE registration_id='r1' AND status='REGISTERED'
        """)
        self.db.execute("""
          UPDATE d1_campus_event SET registered_count=MAX(0,registered_count-1)
          WHERE event_id='EVT1'
        """)
        self.assertTrue(self.register('u1','r2','2099-01-03T00:00:00Z'))
        self.assertEqual(self.db.execute(
            "SELECT registered_count FROM d1_campus_event"
        ).fetchone()[0], 1)
        self.assertEqual(self.db.execute(
            "SELECT status FROM d1_event_registration WHERE user_id='u1'"
        ).fetchone()[0], 'REGISTERED')

    def test_capacity_blocks_another_user(self):
        self.assertTrue(self.register('u1','r1','2099-01-01T00:00:00Z'))
        self.assertFalse(self.register('u2','r2','2099-01-02T00:00:00Z'))
        self.assertEqual(self.db.execute(
            "SELECT registered_count FROM d1_campus_event"
        ).fetchone()[0], 1)

    def tearDown(self):
        self.db.close()

if __name__ == '__main__':
    unittest.main(verbosity=2)
