-- Step 12: indexes and compatibility metadata for notices, notifications,
-- academic discussions, private messages and campus chat.
ALTER TABLE d1_notice ADD COLUMN storage_backend TEXT NOT NULL DEFAULT 'LEGACY';
CREATE INDEX IF NOT EXISTS ix_d1_notice_audience_status_publish ON d1_notice(target_type, status, publish_at, expiry_at);
CREATE INDEX IF NOT EXISTS ix_d1_notice_read_user_notice ON d1_notice_read(user_id, notice_id);
CREATE INDEX IF NOT EXISTS ix_d1_notification_user_read_created ON d1_notification(user_id, is_read, created_at);
DELETE FROM d1_device_token WHERE rowid NOT IN (SELECT MIN(rowid) FROM d1_device_token GROUP BY user_id, token);
CREATE UNIQUE INDEX IF NOT EXISTS ux_d1_device_token_user_token ON d1_device_token(user_id, token);
CREATE INDEX IF NOT EXISTS ix_d1_device_token_user_active ON d1_device_token(user_id, is_active);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_student_status_recent ON d1_discussion(student_id, status, last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_faculty_status_recent ON d1_discussion(faculty_id, status, last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_discussion_message_discussion_created ON d1_discussion_message(discussion_id, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_student_status_recent ON d1_conversation(student_id, status, last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_conversation_faculty_status_recent ON d1_conversation(faculty_id, status, last_message_at);
CREATE INDEX IF NOT EXISTS ix_d1_message_conversation_created ON d1_message(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS ix_d1_chat_room_status_created ON d1_chat_message(room_id, status, created_at);
