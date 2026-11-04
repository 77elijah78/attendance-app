# Architecture and implementation plan

## Constraints and decisions
- Android is the target; all operational data and processing are local. No application backend, analytics, cloud sync, or online authentication. EAS is optional build infrastructure, not a runtime service.
- Expo SDK 58 with Expo Router and strict TypeScript. The project requires Node 22.13 or newer.
- SQLite is the source of truth. Schema changes are forward-only, versioned by `PRAGMA user_version`; foreign keys and unique employee/date constraints are enabled. Repositories use parameterized SQL. Expo SQLite is used directly initially to avoid a second migration mechanism; evaluate Drizzle against the SDK and migration approach before adopting it.
- Schedule snapshots should accompany attendance calculations so changing defaults cannot silently rewrite history. Dates are local calendar dates; timestamps are ISO instants. Overnight shifts require explicitly attaching checkout to the shift's start date, not today's date.
- Business rules and validation belong in independent services; UI coordinates but does not compute domain metrics. Forms need field-level validation and confirmation for destructive actions.
- Backups must be versioned, checked and validated before a transactional restore. Backups and spreadsheets are sensitive and **not encrypted** unless explicit encryption is implemented. Sharing can move data outside the device and must be user-initiated.

## Delivery phases
1. Foundation: router shell, database migrations, types, validation, schedule-based attendance service, tests.
2. Employee and daily attendance workflows: CRUD, safe deletions, check-in/out, corrections and history; paginate large lists.
3. Reporting: database-backed dashboard and grouped reports with transparent denominator rules (scheduled days less holidays/leave).
4. Excel: worksheet/column mapping, editable validation preview, duplicate checks, transactional import modes; real XLSX reports and templates with explicit sharing.
5. Backup/restore: versioned, integrity-checked portable format, transactional validation and explicit confirmation.
6. Settings, schedules, leave, holidays and audit UI; authentication/lock only after threat-model review.
7. Verify strict typecheck, unit and SQLite integration tests, compatibility audit, Android build, airplane mode, persistence after restart, large datasets, file pickers and restore on real devices.

## Attendance policy
A shift is keyed by its scheduled start date. Grace is a threshold: if arrival is later than start plus grace, lateness is the full delay from start. Net worked minutes equal elapsed minutes minus a configured unpaid break, floored at zero. Overtime is the excess of net work over required minutes; early departure is measured against the scheduled end. Missing checkout is incomplete; invalid or reversed timestamps are rejected. Half-day and policy exceptions need explicit configurable rules before production use. Device time zone and DST changes must be exercised on device.

## Definition of done
A release is not production-ready until all requested workflows are implemented and Android/device tests, upgrade migrations, offline tests and security/dependency review pass. Any incomplete features must be identified explicitly, not hidden behind placeholders.
