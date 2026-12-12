-- KIST migration safety layer.
-- This table is an import staging/archive layer, not a replacement for normalized
-- feature tables. It allows source documents to be imported and reconciled without
-- dropping or overwriting the original MongoDB records during phased migration.
CREATE TABLE IF NOT EXISTS legacy_import_runs (
    id TEXT PRIMARY KEY,
    source_system TEXT NOT NULL DEFAULT 'legacy_mongodb',
    started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TEXT,
    status TEXT NOT NULL DEFAULT 'STARTED' CHECK (status IN ('STARTED','COMPLETED','FAILED')),
    source_record_count INTEGER NOT NULL DEFAULT 0,
    imported_record_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS legacy_import_records (
    id TEXT PRIMARY KEY,
    import_run_id TEXT NOT NULL REFERENCES legacy_import_runs(id),
    source_model TEXT NOT NULL,
    source_id TEXT NOT NULL,
    payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
    source_created_at TEXT,
    source_updated_at TEXT,
    imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (source_model, source_id)
);

CREATE INDEX IF NOT EXISTS idx_legacy_import_model ON legacy_import_records(source_model, source_id);
CREATE INDEX IF NOT EXISTS idx_legacy_import_run ON legacy_import_records(import_run_id);
