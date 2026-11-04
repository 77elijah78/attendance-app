import { z } from 'zod';
import {fa} from '../../i18n/fa';
import {latinDigits} from '../calendar/jalali';
const validDate = (value: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const d = new Date(`${value}T12:00:00`); return Number.isFinite(d.getTime()) && [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-') === value; };
export const employeeSchema = z.object({
  employeeCode: z.string().trim().min(1,fa.employee.requiredCode).max(40,fa.employee.tooLong),
  firstName: z.string().trim().min(1,fa.employee.requiredFirst).max(100,fa.employee.tooLong),
  lastName: z.string().trim().min(1,fa.employee.requiredLast).max(100,fa.employee.tooLong),
  fatherName:z.string().trim().max(100,fa.employee.tooLong),
  nationalId:z.string().trim().transform(latinDigits).pipe(z.string().min(1,fa.employee.nationalRequired).max(40,fa.employee.tooLong)),
  companyCode:z.string().trim().max(100,fa.employee.tooLong),
  bankAccount:z.string().trim().max(100,fa.employee.tooLong),
  phoneNumber: z.string().trim().max(40,fa.employee.tooLong), department: z.string().trim().max(100,fa.employee.tooLong), jobTitle: z.string().trim().max(100,fa.employee.tooLong),
  hireDate: z.string().refine(value=>value===''||validDate(value),fa.employee.invalidDate),
  notes: z.string().trim().max(2000,fa.employee.tooLong), isActive: z.boolean(),
});
export type EmployeeInput = z.infer<typeof employeeSchema>;
export type Employee = EmployeeInput & { id: string; createdAt: string; updatedAt: string };
