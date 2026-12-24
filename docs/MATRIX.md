# Weekly attendance matrix

- Dates use local calendar arithmetic at noon; the week start is stored in `app_settings.week_start` and defaults to Saturday for the Persian app. Gregorian ISO date strings key SQLite records; display and date selection use Jalali dates.
- The daily editor at `/attendance/check-in` (the existing route is retained for compatibility) provides a Jalali date selector and explicit **remote** and **on-site** buttons for every employee. It does not collect check-in, check-out, absence, leave, or working-hour values.
- The weekly matrix uses the same two database statuses. Every employee/date cell has explicit **on-site** (`حضور`) and **remote** (`دورکاری`) buttons; tapping a recorded status mark (`ح` or `د`) clears the cell. Persian marks are presentation only. Every v3 record is editable.
- Each write and its before/after audit record are transactional. Writes are serialized and stale records are rejected. UI changes are optimistic and rolled back/reloaded after an error.
- Schema v3 deliberately deletes all attendance rows from v1/v2 during upgrade. Other tables, including legacy schedule and leave tables, are retained for compatibility but do not create daily attendance records.
- Weekly export respects the current filters and reads a transactionally consistent snapshot in pages. It creates a generic XLSX, not a custom-template export. Workbook generation is in-memory and may block the UI on large datasets.
- The matrix uses `SafeAreaView` from `react-native-safe-area-context`; the root layout installs `SafeAreaProvider`.
