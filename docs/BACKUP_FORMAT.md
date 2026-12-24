# Attendance Ledger backup format v3

New backups use `version: 3` and `schemaVersion: 3`, matching SQLite `PRAGMA user_version = 3`. The v1 and v2 envelopes remain readable for compatibility, but their attendance rows are intentionally discarded during conversion: schema v3 keeps only daily `remote` and `on_site` records. Take a separate backup of current data before upgrading or restoring an older file.

## Envelope

UTF-8 JSON object with these keys in generated order:

- `format`: `attendance-ledger-backup`
- `version`: integer `3`
- `schemaVersion`: integer `3`
- `createdAt`: ISO 8601 timestamp with offset
- `data`: named arrays for `employees`, `attendance`, `departments`, `work_schedules`, `leaves`, `holidays`, `app_settings`, and `audit_history`. Attendance rows contain `id`, `employeeId`, `attendanceDate`, `status`, `source`, `createdAt`, and `updatedAt`; `status` is `remote` or `on_site`.
- `checksum`: lowercase SHA-256 hex digest of the UTF-8 bytes of `JSON.stringify` of the preceding fields without `checksum`. Whitespace in the file is not significant. This is an integrity check, **not** a signature or encryption; anyone who can modify the file can recompute it.

Unknown properties, incompatible versions, missing columns, invalid settings, missing referenced employees, and invalid relationships are rejected. SQL uniqueness, CHECK and foreign-key checks are enforced during restore. Backups can contain sensitive personnel and salary information and are **unencrypted**. Use a secure, trusted location.

## Legacy conversion

- v1 backups are checksum-verified, missing employee identity fields are initialized as in the v2 migration, and legacy attendance rows are removed.
- v2 backups are checksum-verified and legacy attendance rows are removed.
- The converted data is sealed as a new v3 backup. Restore remains transactional and deletes/inserts rows in dependency order inside one transaction, followed by `PRAGMA foreign_key_check`.

## Procedure and limitations

Snapshot checks SQLite integrity and references, then reads tables within a single transaction. Android's native share sheet hands off the file; the app cannot know whether the recipient saved it. Restore selection is copied into app cache and validated before the destructive review step. Failures roll back. The app does not immediately clean shared cache files because the destination may still be reading them.

A checksum match does not prove a file is safe or trustworthy. Only restore files from a trusted source and verify a separate backup of current data before replacement. File picking, share destinations, transfer between devices, SQLite behavior on Android, and airplane mode remain to be tested on actual devices.
