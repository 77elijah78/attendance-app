# Architecture and implementation plan

## Constraints and decisions
- Android is the target; all operational data and processing are local. No application backend, analytics, cloud sync, or online authentication. EAS is optional build infrastructure, not a runtime service.
- Expo SDK 58 with Expo Router and strict TypeScript. The project requires Node 22.13 or newer.
- SQLite is the source of truth. Schema changes are forward-only and versioned by `PRAGMA user_version`; foreign keys and unique employee/date constraints are enabled. Repositories use parameterized SQL.
- Safe-area layout uses `SafeAreaProvider` and `SafeAreaView` from `react-native-safe-area-context`, rather than the React Native core `SafeAreaView`.
- Backups are versioned, checked and validated before a transactional restore. Backups and spreadsheets are sensitive and **not encrypted** unless explicit encryption is implemented. Sharing can move data outside the device and must be user-initiated.

## Daily attendance model
- One row per employee and local calendar date stores only `status = remote` or `status = on_site`, plus record metadata and audit timestamps. There are no check-in/out timestamps, absence/leave statuses, working-minute calculations, or schedule snapshots in the v3 attendance table.
- The daily editor and weekly matrix both write this model. An unrecorded day has no row; it is not an absence.
- Migration v3 intentionally drops and recreates the attendance table, deleting all v1/v2 attendance rows. Employees, settings, leaves, holidays, audit history, and other tables are retained. Take a separate backup before upgrading.
- Legacy schedule settings and leave tables remain in the database/backup format for compatibility, but they do not generate attendance rows or timed calculations in this workflow.

## Delivery phases
1. Foundation: router shell, database migrations, types, validation, local daily location service, tests.
2. Employee and daily attendance workflows: CRUD, safe deletions, remote/on-site editing, corrections and history; paginate large lists.
3. Reporting: database-backed dashboard and grouped reports using the actual remote/on-site records; unrecorded days remain empty.
4. Excel: worksheet/column mapping, editable validation preview, duplicate checks, transactional import modes; real XLSX reports and templates with explicit sharing.
5. Backup/restore: versioned, integrity-checked portable format, transactional validation and explicit confirmation. v3 backups contain only the new attendance shape; v1/v2 attendance rows are discarded during conversion.
6. Settings, schedules, leave, holidays and audit UI; authentication/lock only after threat-model review.
7. Verify strict typecheck, unit and SQLite integration tests, compatibility audit, Android build, airplane mode, persistence after restart, large datasets, file pickers and restore on real devices.

## Definition of done
A release is not production-ready until all requested workflows are implemented and Android/device tests, upgrade migrations, offline tests and security/dependency review pass. Any incomplete features must be identified explicitly, not hidden behind placeholders. The v3 destructive attendance migration and real-device safe-area behavior require explicit device verification.
