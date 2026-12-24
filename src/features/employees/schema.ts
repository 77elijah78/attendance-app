import { z } from 'zod';
import { fa } from '../../i18n/fa';
import { latinDigits } from '../calendar/jalali';
import { normalizeEmployeeCode } from './code';

const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00`);
  return Number.isFinite(d.getTime()) && [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') === value;
};

const employeeCode = z.string()
  .transform(normalizeEmployeeCode)
  .pipe(z.string()
    .min(1, fa.employee.requiredCode)
    .max(40, fa.employee.tooLong)
    .regex(/^[0-9]+$/, fa.employee.numericCode));

// Existing databases can contain legacy codes. This schema is only used when
// an existing record keeps its code unchanged; new records use employeeSchema.
const existingEmployeeCode = z.string().trim().min(1, fa.employee.requiredCode).max(40, fa.employee.tooLong);

export const employeeSchema = z.object({
  employeeCode,
  firstName: z.string().trim().min(1, fa.employee.requiredFirst).max(100, fa.employee.tooLong),
  lastName: z.string().trim().min(1, fa.employee.requiredLast).max(100, fa.employee.tooLong),
  fatherName: z.string().trim().max(100, fa.employee.tooLong),
  nationalId: z.string().trim().transform(latinDigits).pipe(z.string().min(1, fa.employee.nationalRequired).max(40, fa.employee.tooLong)),
  companyCode: z.string().trim().max(100, fa.employee.tooLong),
  bankAccount: z.string().trim().max(100, fa.employee.tooLong),
  phoneNumber: z.string().trim().max(40, fa.employee.tooLong),
  department: z.string().trim().max(100, fa.employee.tooLong),
  jobTitle: z.string().trim().max(100, fa.employee.tooLong),
  hireDate: z.string().refine(value => value === '' || validDate(value), fa.employee.invalidDate),
  notes: z.string().trim().max(2000, fa.employee.tooLong),
  isActive: z.boolean(),
});

export const employeeSchemaForExisting = employeeSchema.extend({ employeeCode: existingEmployeeCode });
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type Employee = EmployeeInput & { id: string; createdAt: string; updatedAt: string };

/** Validate new/changed codes numerically while allowing an unchanged legacy code. */
export function parseEmployeeInput(raw: EmployeeInput, existingCode?: string) {
  const unchangedLegacyCode = existingCode !== undefined && existingCode === raw.employeeCode.trim() && !/^[0-9]+$/.test(raw.employeeCode.trim());
  return (unchangedLegacyCode ? employeeSchemaForExisting : employeeSchema).safeParse(raw);
}
