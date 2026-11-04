# Backup format update: v2

New backups use version 2/schemaVersion 2 and include fatherName, nationalId (nullable for migrated records), companyCode and bankAccount. The v1 structure below is retained for compatibility: original v1 checksums are validated against the original v1 schema before conversion, then the new fields are initialized empty/null. Restore remains transactional. Older applications cannot restore v2 files.

# Attendance Ledger backup format v1

This format is intended for transferring the **implemented SQLite database data** between instances of the same schema version. It is not a replacement for device-tested disaster recovery. Profile photos are not implemented or transferred; a database containing a non-null photo URI is rejected rather than producing a misleading backup. The current importer accepts files up to 30 MiB.

## Envelope

UTF-8 JSON object with these keys in generated order:

- `format`: `attendance-ledger-backup`
- `version`: integer `1`
- `schemaVersion`: integer `1`, matching SQLite `PRAGMA user_version`
- `createdAt`: ISO 8601 timestamp with offset
- `data`: named arrays for `employees`, `attendance`, `departments`, `work_schedules`, `leaves`, `holidays`, `app_settings`, and `audit_history`. Rows are objects containing every v1 column. SQLite integer booleans remain numbers and nullable values remain JSON null.
- `checksum`: lowercase SHA-256 hex digest of the UTF-8 bytes of `JSON.stringify` of the preceding five fields after applying the v1 schema's key ordering. Whitespace in the file is not significant. This is an integrity check, **not** a signature or password-protected encryption; anyone who can modify the file can recompute it.

Unknown properties, incompatible version numbers, missing columns, invalid settings, missing referenced employees, and open records without usable schedules are rejected. SQL uniqueness, CHECK and foreign-key checks are also enforced during restore. A future app version must add an explicit format/schema migration or reject older/newer versions; it must not silently ignore fields. Backups can contain sensitive personnel and salary information and are **unencrypted**. Use a secure, trusted location.

## Procedure

Snapshot checks SQLite integrity and references, then reads tables within a single transaction. Android's native share sheet is used to hand off the file: the app cannot know whether the recipient actually saved it. Restore selection is copied into the app cache and validated before the review step. Confirmation is destructive. Restore deletes and inserts in dependency order in a single transaction, then runs `PRAGMA foreign_key_check` before committing; failures roll back. The application does not currently clean up shared cache files immediately, because the destination may still be reading them. Protect the device and inspect/clear cache according to your retention requirements.

A checksum match does not prove a file is safe or trustworthy. Only restore files from a trusted source and verify a separate backup of current data before replacement. File picker, share destinations, transfer between devices, SQLite behavior on Android, and airplane mode remain to be tested on actual devices.
