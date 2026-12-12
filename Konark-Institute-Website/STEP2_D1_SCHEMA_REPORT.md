# Step 2 — D1 Model Schema Conversion

**Status: schema migration generated; runtime repositories and API conversion are not part of Step 2.**

## Source-derived scope
- Mongoose schema models converted: **46** (47 filenames include `Event.js`, which aliases `CampusEvent.js`; therefore 46 independent models).
- Explicit D1 tables created: **46** (`d1_*` names avoid colliding with existing transitional tables).
- Field mappings: **733**.
- Distinct D1 indexes created (including source-defined compound indexes): **505**. The migration contains 606 `CREATE INDEX IF NOT EXISTS` statements before SQLite deduplicates repeated equivalent names.
- All **733** top-level model fields are mapped to dedicated D1 columns. Eighteen nested/array fields use JSON text with `json_valid` checks; scalar fields are mapped to TEXT / REAL / INTEGER. 275 source-required fields are marked NOT NULL.
- Mongoose ObjectId references are represented as TEXT; **177** source-declared references link to matching D1 model tables. The `Discussion.sectionId -> Section` reference has no `Section` model in the supplied source and remains a TEXT reference without an invented table.
- `created_at` and `updated_at` columns are included where the Mongoose schema uses `timestamps: true`; explicitly declared timestamp fields are mapped as normal model fields.

## Important limitations / next work
- This is a schema-layer migration only. Existing Worker route handlers and controllers do not automatically use these new tables yet.
- MongoDB ObjectId values must be mapped to D1 `id` values during any future data import. The current user requested a new Cloudflare architecture and has not requested old database data import.
- Mongoose middleware, virtuals, statics, validators, and controller business rules must be reimplemented in Worker services and tested in later steps; SQL schema alone does not preserve runtime behavior.
- Existing transitional migrations `0001`–`0006` remain unchanged. Apply `0007` after them on a clean D1 database.
- Scalar and compound non-text indexes declared in Mongoose are carried over. MongoDB text indexes are not copied as ordinary SQL indexes; Worker search/FTS behavior is a later service-layer task.
- Enum lists and some dynamic defaults are preserved in the field mapping source inventory; enforce them in Worker validation when each module is migrated.

## Files added
- `migrations/0007_normalized_model_schema.sql`
- `D1_MODEL_FIELD_MAPPING.csv`
- `STEP2_D1_SCHEMA_REPORT.md`

## Alias handling
- `Event.js` exports `CampusEvent`; it does not define a second independent Mongoose collection. Both legacy route naming and model alias must resolve to `d1_campus_event`.

## Reproducible local schema test
Run from `Konark-Institute-Website`:

```bash
python3 test/d1-model-schema.test.py
```

This uses Python's built-in SQLite engine to execute migrations `0001` through `0007` in order and checks table count, field-map count, foreign-key declaration consistency, JSON validation, and required-field constraints. Cloudflare D1 deployment itself still requires the user's real D1 database ID and Cloudflare account.
