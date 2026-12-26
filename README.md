> گزارش ماهانهٔ پیش‌فرض و فیلدهای هویتی افزوده شده‌اند؛ قالب سفارشی اکسل هنوز پشتیبانی نمی‌شود. وضعیت تأیید و محدودیت‌ها: [docs/MONTHLY_PARTIAL.md](docs/MONTHLY_PARTIAL.md).

# Attendance Ledger — development build

> **Not production-ready. Do not use for real employee data.** This is a partial implementation of the requested system. Custom template export, several settings and management workflows, and important device verification are still missing. Backup/restore is implemented but has not been validated on Android devices. With Android automatic backup disabled, uninstalling the app or clearing its storage can permanently destroy data. Do not rely on this build to preserve business records.
>
> **Upgrade warning:** database migration v3 deliberately deletes all legacy attendance rows. Daily attendance now stores only remote/on-site. Keep a separate backup before installing this version.

## Status

Implemented in source:
- Expo Router Android app, local SQLite, versioned migrations through v3, parameterized SQL, foreign-key constraints, unique employee/date and indexes.
- Employee create/edit/details/delete with confirmation and history guard, activation, numeric generated codes starting at `0`, manual numeric codes, search, paged list and validation. Existing legacy codes are preserved unless deliberately changed to a numeric code.
- Persian RTL interface, bundled Vazirmatn fonts, a Jalali date picker and Jalali presentation backed by Gregorian ISO database values. RTL and adaptive layout require device verification.
- Weekly attendance matrix with seven local dates, frozen-name overlay, date picker, search, department filter, paginated active employees, orientation controls, and audited explicit remote/on-site buttons for every employee/date. Every v3 cell is editable; an empty cell means unrecorded, not absent. The existing daily route provides a Jalali date selector and the same explicit choices.
- Generic weekly XLSX export with Persian remote/on-site marks. This is not a template-based export.
- Separate local XLSX/XLS employee import with worksheet choice, automatic/manual mapping, validation, preview, add/update modes, duplicate checks, explicit confirmation and transactional import. See limitations below.
- Daily remote/on-site records for any selected Jalali date, with a clear action for an unrecorded day and basic attendance history. No check-in, check-out, absence, leave, or working-hours data is collected.
- The visible **برنامه کاری** schedule editor and its Reports card/route have been removed. Legacy schedule preferences and leave/holiday tables remain in the database and backups deliberately for compatibility; they do not create timed attendance or absence records in the remote/on-site workflow.
- Versioned JSON backup and transactional restore with checksum validation, file selection, review and explicit destructive confirmation. Backup files are unencrypted, limited to 30 MiB, and require the user to choose a secure destination. See `docs/BACKUP_FORMAT.md`.
- Database-backed overview and basic date-range attendance XLSX export through Android sharing. Export rows are actual records, not inferred absences. The file is generated in app cache and the user must choose a destination; sharing may transmit personal data outside the device.
- Business-rule tests, XLSX round-trip test, and SQLite schema/constraint/persistence test using Node SQLite. See caveats below.

**Not implemented:** custom Excel template import, management and template-based export; downloadable employee import template; inline correction of invalid spreadsheet rows; employee salary/photo; employee filters and sort choices; company and other application settings; per-employee schedules; corrections and audit UI; department, holidays and leave management; timed attendance policy rules; rich reports, denominator-aware attendance percentages, advanced analytics, report column selection and employee exports; PIN/biometrics; runtime language selection and theming. The schema reserves some fields/tables, but that does not mean corresponding features exist. There is no production APK or AAB in this project.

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

## App icon and splash screen

Replace the assets referenced by `app.json`, then rebuild the native app. The exact main/iOS icon, Android adaptive-icon, and splash paths and settings are documented in [docs/ASSETS.md](docs/ASSETS.md). Expo Go JavaScript reloads do not replace an installed app's icon or splash screen.

## Weekly matrix and employee import limitations

The matrix displays Jalali dates while retaining local Gregorian ISO dates for all database keys. A new installation defaults to Saturday; an existing `week_start` preference is preserved and the start day can be cycled. The matrix orientation button cycles automatic, landscape and portrait; leaving the screen restores the prior platform policy. In landscape, the controls are in a scrollable side column and the attendance grid has its own measured height, with horizontal scrolling for narrow grids. Portrait retains the stacked layout. These orientation and layout behaviors still require physical React Native/device verification; orientation unit tests alone do not verify visibility or touch behavior. Empty means unrecorded. Each cell has explicit **on-site** (`حضور`) and **remote** (`دورکاری`) buttons; tapping a recorded status mark (`ح` or `د`) clears that cell. Every v3 record is editable. The daily editor at the existing `/attendance/check-in` route provides the same two choices for any selected date. Matrix rows contain no times, leave records, or working-hour calculations; edits are recorded in audit history.

The import accepts trusted XLS/XLSX files up to 5 MiB and 500 data rows after the selected header. The user can enter the absolute, 1-based Excel row containing the column headers; it defaults to row `1`. Title or blank rows before that row are excluded, only subsequent rows are imported, and preview row numbers retain their actual Excel positions, including interior blank rows. Rows can be reviewed in batches of 25, but incorrect data must currently be corrected in the source workbook. Missing/blank optional fields do not clear existing values; update mode preserves them. Full name splits at the first whitespace. Dates may be actual Excel dates, ISO `YYYY-MM-DD`, or explicit Jalali `YYYY/MM/DD` (Persian or Latin digits); numeric Excel codes may already have lost leading zeros. Imports and preview parse the workbook on the JS thread; large/complex workbooks may affect responsiveness. These size caps do not prevent all malicious decompression bombs: **only import trusted files**. The workbook may be copied into app cache. Import and Android file selection have not been device-tested.

The generic weekly XLSX is a new workbook and is **not** a custom template export. Custom template import, mapping, preservation and export are not implemented. SheetJS Community's writer does not reliably preserve full template styling; a compatible, security-reviewed round-trip implementation and real-workbook tests are needed rather than silently discarding formatting.

## Current attendance policy

Each employee/date has at most one daily location record with status `remote` or `on_site`. An unrecorded day has no attendance row and is not treated as an absence. The daily editor accepts any Jalali date; the weekly matrix provides the same choices for a week. Schema v3 intentionally removes all v1/v2 attendance rows during upgrade, including timed, absent, leave, and calculated records. Other tables and settings are retained for compatibility but do not generate attendance rows. Take a separate backup before upgrading.

## Security and limitations

SQLite, cached XLSX files and personal information are not encrypted by this app. There is no app lock. Backups are unencrypted; the SHA-256 checksum detects accidental changes but does not authenticate the source. Device compromise, Android sharing and backups created by other means are outside the app's protection. Sharing/reporting is explicitly initiated by the user; sharing targets may upload data. Existing attendance or leave records block deletion; deactivate people instead. Remote/on-site records can be changed or cleared from the daily editor or matrix. List paging exists, but 5,000-employee performance is not validated; exports materialize results in memory and are not suitable for large datasets yet. Review the remaining npm audit advisories before release.

## Verification performed

- Strict TypeScript check, ESLint, and fifty-four Node tests passed. Tests exercise backup v3 integrity and legacy conversion, SQLite rollback, migration deletion, schedule persistence, numeric employee codes, explicit matrix writes, RTL XLSX output, absolute Excel header rows and preview numbering, and portrait/landscape grid dimensions using Node SQLite/JavaScript, not the Android native runtime. Safe-area provider/view behavior and the landscape layout still require physical-device verification.
- Metro produced an Android Hermes bundle with 1,516 modules; this is **not** an Android binary or device test.
- Android prebuild manifest showed the internet permission marked for removal and automatic backup disabled. Final manifest merging, actual permissions, offline operation, native file picking and sharing, backup transfer between Android devices, Expo SQLite transactions, app upgrade/restart behavior, 5,000-record performance, matrix touch/scroll behavior, Jalali picker, orientation, RTL drawing, accessibility/font scaling, employee import and device tests have not been verified.
- The latest `npm ci` audit reported eight vulnerabilities (1 low, 5 moderate, 1 high, and 1 critical); review them before release.

See `docs/ARCHITECTURE.md` for architecture, policy assumptions and the remaining implementation plan.
