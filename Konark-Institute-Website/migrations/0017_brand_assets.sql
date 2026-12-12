CREATE TABLE IF NOT EXISTS kist_brand_assets (
  asset_type TEXT PRIMARY KEY CHECK (asset_type IN ('logo','campus')),
  drive_file_id TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);
