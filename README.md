> گزارش ماهانهٔ پیش‌فرض و فیلدهای هویتی افزوده شده‌اند؛ قالب سفارشی اکسل هنوز پشتیبانی نمی‌شود. وضعیت تأیید و محدودیت‌ها: [docs/MONTHLY_PARTIAL.md](docs/MONTHLY_PARTIAL.md).

# Attendance Ledger — development build

> **Not production-ready. Do not use for real employee data.** This is a partial implementation of the requested system. Custom template export, several settings and management workflows, and important device verification are still missing. Backup/restore is implemented but has not been validated on Android devices. With Android automatic backup disabled, uninstalling the app or clearing its storage can permanently destroy data. Do not rely on this build to preserve business records.

## Status

Implemented in source:
- Expo Router Android app, local SQLite, versioned initial migration, parameterized SQL, foreign-key constraints, unique employee/date and indexes.
- Employee create/edit/details/delete with confirmation and history guard, activation, generated or manual codes, search, paged list and validation.
- Persian RTL interface, bundled Vazirmatn fonts, a Jalali date picker and Jalali presentation backed by Gregorian ISO database values. RTL and adaptive layout require device verification.
- Weekly attendance matrix with seven local dates, frozen-name overlay, date picker, search, department filter, paginated active employees, orientation controls, and audited present/absent/leave cycles. Existing timestamped, annotated or special-status records are protected. The original check-in/out screen remains available from the matrix.
- Generic weekly XLSX export with Persian status characters. This is not a template-based export.
- Separate local XLSX/XLS employee import with worksheet choice, automatic/manual mapping, validation, preview, add/update modes, duplicate checks, explicit confirmation and transactional import. See limitations below.
- Today check-in, explicit absence, check-out of open shifts including previous-date shifts, snapshot of the schedule in effect at check-in, and basic attendance history.
- Local default schedule settings, including working days, times and durations; settings updates and their audit entries are transactional. Working days are not yet used to calculate automatic absences or days off.
- Versioned JSON backup and transactional restore with checksum validation, file selection, review and explicit destructive confirmation. Backup files are unencrypted, limited to 30 MiB, and require the user to choose a secure destination. See `docs/BACKUP_FORMAT.md`.
- Database-backed overview and basic date-range attendance XLSX export through Android sharing. Export rows are actual records, not inferred absences. The file is generated in app cache and the user must choose a destination; sharing may transmit personal data outside the device.
- Business-rule tests, XLSX round-trip test, and SQLite schema/constraint/persistence test using Node SQLite. See caveats below.

**Not implemented:** custom Excel template import, management and template-based export; downloadable employee import template; inline correction of invalid spreadsheet rows; employee salary/photo; employee filters and sort choices; company and other application settings; per-employee schedules; corrections and audit UI; department, holidays and leave management; full statuses and policy rules; rich reports, denominator-aware attendance percentages, advanced analytics, report column selection and employee exports; PIN/biometrics; runtime language selection and theming. The schema reserves some fields/tables, but that does not mean corresponding features exist. There is no production APK or AAB in this project.

## Requirements

- Node 22.13 or later, npm, Android Studio/SDK for local builds, or an Android device and Expo Go for initial development. SDK 58-compatible tooling is required.
- Internet is needed for installing dependencies, developing, and optionally EAS Build. The installed app's intended core operation is offline. Production app configuration blocks Android `INTERNET`, disables Expo updates and disables Android automatic backup. This has not been validated in a final merged release manifest or on a physical device. Shared files can still leave the device through other applications by explicit user action.
- The SheetJS 0.20.3 package is vendored in `vendor/`; the lockfile records integrity. The npm-registry xlsx 0.18.5 has known advisories and must not be substituted without review.

## Setup and checks

```sh
npm ci
npm run typecheck
npm test
npx expo install --check
npx expo start
```

Use Expo Go to scan the QR code for exploratory development, with your computer and phone connected as required by Expo. Expo Go is a separate host app and its permissions/network behavior do not establish standalone-app offline behavior. The `node:sqlite` integration smoke test may print an experimental warning. Tests do not exercise Expo SQLite on Android.

## Android builds

The identifier `com.attendanceledger.app` is an example; change `expo.android.package` in `app.json` to a unique identifier you control before distribution. Replace the template icons and configure signing/project ownership. EAS requires an Expo account and upload/build infrastructure; this is not a runtime dependency. From the project directory:

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview    # installable APK
npx eas-cli@latest build --platform android --profile production # AAB for Play
```

For local builds, see Expo's `npx expo run:android` and EAS local build documentation. A debug/dev client needs networking for Metro; the blocked INTERNET permission is intended for offline standalone releases, so development builds may need a separate config. Install an APK via `adb install path/to/file.apk` or transfer it to a device and use Android's package installer. No APK/AAB build was run in this environment.

## Weekly matrix and employee import limitations

The matrix displays Jalali dates while retaining local Gregorian ISO dates for all database keys and calculations. A new installation defaults to Saturday; an existing `week_start` preference is preserved and the start day can be cycled. The matrix orientation button cycles automatic, landscape and portrait; leaving the screen restores the prior platform policy. This behavior has not been validated on a device. Empty means no attendance record. Cells with timestamps, notes, calculated minutes, schedules or non-cycle statuses are read-only so an accidental tap cannot delete detail; `●` indicates a protected record. The former check-in/out screen is available through the button at the top. Manual matrix rows are attendance-only and do not create leave records or calculate working hours. Their edits are recorded in audit history.

The import accepts trusted XLS/XLSX files up to 5 MiB and 500 worksheet data rows, with headers on the first sheet row. Rows can be reviewed in batches of 25, but incorrect data must currently be corrected in the source workbook. Missing/blank optional fields do not clear existing values; update mode preserves them. Full name splits at the first whitespace. Dates may be actual Excel dates, ISO `YYYY-MM-DD`, or explicit Jalali `YYYY/MM/DD` (Persian or Latin digits); numeric Excel codes may already have lost leading zeros. Imports and preview parse the workbook on the JS thread; large/complex workbooks may affect responsiveness. These size caps do not prevent all malicious decompression bombs: **only import trusted files**. The workbook may be copied into app cache. Import and Android file selection have not been device-tested.

The generic weekly XLSX is a new workbook and is **not** a custom template export. Custom template import, mapping, preservation and export are not implemented. SheetJS Community's writer does not reliably preserve full template styling; a compatible, security-reviewed round-trip implementation and real-workbook tests are needed rather than silently discarding formatting.

## Current attendance policy

The initial default schedule is 09:00–17:00, 60 unpaid break minutes, 420 required minutes and a five-minute lateness threshold. These values and weekly working days can be changed under Reports → Work schedule. When the threshold is exceeded the entire delay is counted as late. Worked minutes are elapsed minutes less the fixed break, floored at zero; overtime is worked minutes above the configured required minutes. The break is subtracted even for short shifts. There is no automatic half-day policy. Records use a local start date and ISO timestamps; checkout can occur the next day. Settings changes apply to future check-ins; existing records use their stored schedule snapshots. DST and time-zone-change behavior needs device testing.

## Security and limitations

SQLite, cached XLSX files and personal information are not encrypted by this app. There is no app lock. Backups are unencrypted; the SHA-256 checksum detects accidental changes but does not authenticate the source. Device compromise, Android sharing and backups created by other means are outside the app's protection. Sharing/reporting is explicitly initiated by the user; sharing targets may upload data. Existing attendance or leave records block deletion; deactivate people instead. A previous open shift prevents a new check-in. One-tap correction is available for simple matrix records; corrections to timed or otherwise protected records are not yet available through the UI. List paging exists, but 5,000-employee performance is not validated; exports materialize results in memory and are not suitable for large datasets yet. Review the remaining npm audit advisories before release.

## Verification performed

- Strict TypeScript check, thirty-two Node tests, and Expo dependency compatibility check passed. Tests exercise backup integrity, SQLite rollback and schedule persistence using Node SQLite, not the Android native runtime.
- Metro produced an Android JavaScript bundle; this is **not** an Android binary or device test.
- Android prebuild manifest showed the internet permission marked for removal and automatic backup disabled. Final manifest merging, actual permissions, offline operation, native file picking and sharing, backup transfer between Android devices, Expo SQLite transactions, app upgrade/restart behavior, 5,000-record performance, matrix touch/scroll behavior, Jalali picker, orientation, RTL drawing, accessibility/font scaling, employee import and device tests have not been verified.
- `npm audit --omit=dev` reported five moderate advisories and no high or critical advisories in the latest check; review them before release.

See `docs/ARCHITECTURE.md` for architecture, policy assumptions and the remaining implementation plan.
