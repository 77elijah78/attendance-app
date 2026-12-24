import { z } from 'zod';
import { decodeSchedule } from '../settings/schedule';

const text = z.string();
const key = z.string().min(1);
const nonnegative = z.number().int().nonnegative();
const employeeV1 = z.strictObject({ id: key, employeeCode: key, firstName: key, lastName: key, phoneNumber: text, department: text, jobTitle: text, hireDate: text, salary: z.number().finite().nullable(), profilePhotoUri: text.nullable(), notes: text, isActive: z.union([z.literal(0), z.literal(1)]), createdAt: text, updatedAt: text });
const attendanceV1 = z.strictObject({ id: key, employeeId: key, attendanceDate: text, checkInTime: text.nullable(), checkOutTime: text.nullable(), totalWorkingMinutes: nonnegative, overtimeMinutes: nonnegative, lateMinutes: nonnegative, earlyDepartureMinutes: nonnegative, status: z.enum(['present', 'absent', 'late', 'on_leave', 'half_day', 'holiday', 'day_off', 'incomplete']), notes: text, source: text, scheduleSnapshot: text.nullable(), createdAt: text, updatedAt: text });
const attendanceV3 = z.strictObject({ id: key, employeeId: key, attendanceDate: text, status: z.enum(['remote', 'on_site']), source: text, createdAt: text, updatedAt: text });
const department = z.strictObject({ id: key, name: text });
const schedule = z.strictObject({ id: key, name: text, config: text });
const leave = z.strictObject({ id: key, employeeId: key, startDate: text, endDate: text, notes: text });
const holiday = z.strictObject({ id: key, holidayDate: text, name: text });
const setting = z.strictObject({ key: key, value: text });
const audit = z.strictObject({ id: key, entityType: text, entityId: text, action: text, details: text, createdAt: text });
const employeeV2 = employeeV1.extend({ fatherName: text, nationalId: key.nullable(), companyCode: text, bankAccount: text });

const dataSchemaV1 = z.strictObject({ employees: z.array(employeeV1), attendance: z.array(attendanceV1), departments: z.array(department), work_schedules: z.array(schedule), leaves: z.array(leave), holidays: z.array(holiday), app_settings: z.array(setting), audit_history: z.array(audit) });
const dataSchemaV2 = dataSchemaV1.extend({ employees: z.array(employeeV2) });
const dataSchemaV3 = dataSchemaV1.extend({ employees: z.array(employeeV2), attendance: z.array(attendanceV3) });
export const dataSchema = dataSchemaV3;

const unsignedV1 = z.strictObject({ format: z.literal('attendance-ledger-backup'), version: z.literal(1), schemaVersion: z.literal(1), createdAt: z.string().datetime({ offset: true }), data: dataSchemaV1 });
const unsignedV2 = z.strictObject({ format: z.literal('attendance-ledger-backup'), version: z.literal(2), schemaVersion: z.literal(2), createdAt: z.string().datetime({ offset: true }), data: dataSchemaV2 });
const unsignedV3 = z.strictObject({ format: z.literal('attendance-ledger-backup'), version: z.literal(3), schemaVersion: z.literal(3), createdAt: z.string().datetime({ offset: true }), data: dataSchemaV3 });
export const unsignedSchema = unsignedV3;
const backupV1 = unsignedV1.extend({ checksum: z.string().regex(/^[0-9a-f]{64}$/) });
const backupV2 = unsignedV2.extend({ checksum: z.string().regex(/^[0-9a-f]{64}$/) });
const backupSchema = unsignedV3.extend({ checksum: z.string().regex(/^[0-9a-f]{64}$/) });

export type BackupData = z.infer<typeof dataSchema>;
export type UnsignedBackup = z.infer<typeof unsignedSchema>;
export type Backup = z.infer<typeof backupSchema>;
export type Hash = (content: string) => Promise<string>;

function withoutChecksum(raw: Record<string, unknown>) {
  const value = { ...raw };
  delete value.checksum;
  return value;
}

type CommonData = {
  employees: { id: string; profilePhotoUri: string | null }[];
  attendance: { employeeId: string }[];
  leaves: { employeeId: string; startDate: string; endDate: string }[];
  app_settings: { key: string; value: string }[];
};

function validateCommonRelationships(data: CommonData) {
  const ids = new Set(data.employees.map(e => e.id));
  if (ids.size !== data.employees.length) throw new Error('Backup contains duplicate employee IDs.');
  if (data.attendance.some(a => !ids.has(a.employeeId)) || data.leaves.some(l => !ids.has(l.employeeId))) throw new Error('Backup contains records referencing missing employees.');
  if (data.leaves.some(l => l.endDate < l.startDate)) throw new Error('Backup contains an invalid leave period.');
  for (const setting of data.app_settings.filter(s => s.key === 'default_schedule')) decodeSchedule(setting.value);
  if (data.employees.some(e => e.profilePhotoUri !== null)) throw new Error('This backup includes profile photo references, which this version cannot transfer safely.');
}

function validateRelationships(data: BackupData) {
  validateCommonRelationships(data);
}

/** The checksum detects accidental changes, not malicious modification. */
export async function sealBackup(data: BackupData, hash: Hash, createdAt = new Date().toISOString()): Promise<Backup> {
  validateRelationships(data);
  const unsigned = unsignedSchema.parse({ format: 'attendance-ledger-backup', version: 3, schemaVersion: 3, createdAt, data });
  return { ...unsigned, checksum: await hash(JSON.stringify(unsigned)) };
}

export async function parseBackup(content: string, hash: Hash): Promise<Backup> {
  let raw: unknown;
  try { raw = JSON.parse(content); } catch { throw new Error('This is not a valid JSON backup.'); }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('This is not an Attendance Ledger backup.');
  const header = raw as Record<string, unknown>;
  if (header.format !== 'attendance-ledger-backup') throw new Error('This is not an Attendance Ledger backup.');

  if (header.version === 1 && header.schemaVersion === 1) {
    const parsed = backupV1.safeParse(raw);
    if (!parsed.success) throw new Error('Backup structure is invalid or contains unsupported fields.');
    const { checksum, ...unsigned } = parsed.data;
    if (await hash(JSON.stringify(withoutChecksum(raw as Record<string, unknown>))) !== checksum) throw new Error('Backup checksum does not match. The file may be damaged or modified.');
    validateCommonRelationships(unsigned.data);
    const migrated = { ...unsigned.data, employees: unsigned.data.employees.map(e => ({ ...e, fatherName: '', nationalId: null, companyCode: '', bankAccount: '' })), attendance: [] };
    return sealBackup(migrated, hash, unsigned.createdAt);
  }

  if (header.version === 2 && header.schemaVersion === 2) {
    const parsed = backupV2.safeParse(raw);
    if (!parsed.success) throw new Error('Backup structure is invalid or contains unsupported fields.');
    const { checksum, ...unsigned } = parsed.data;
    if (await hash(JSON.stringify(withoutChecksum(raw as Record<string, unknown>))) !== checksum) throw new Error('Backup checksum does not match. The file may be damaged or modified.');
    validateCommonRelationships(unsigned.data);
    return sealBackup({ ...unsigned.data, attendance: [] }, hash, unsigned.createdAt);
  }

  if (header.version !== 3 || header.schemaVersion !== 3) throw new Error('Backup version is incompatible with this app.');
  const result = backupSchema.safeParse(raw);
  if (!result.success) throw new Error('Backup structure is invalid or contains unsupported fields.');
  const { checksum } = result.data;
  if (await hash(JSON.stringify(withoutChecksum(raw as Record<string, unknown>))) !== checksum) throw new Error('Backup checksum does not match. The file may be damaged or modified.');
  validateRelationships(result.data.data);
  return result.data;
}
