export type Schedule = { start: string; end: string; requiredMinutes: number; graceMinutes: number; breakMinutes: number };
export type Calculation = { totalWorkingMinutes: number; overtimeMinutes: number; lateMinutes: number; earlyDepartureMinutes: number; status: 'present' | 'late' | 'incomplete' };

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
function localScheduled(date: string, time: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !timePattern.test(time)) throw new Error('Invalid schedule date or time');
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const result = new Date(year, month - 1, day, hour, minute);
  if (result.getFullYear() !== year || result.getMonth() !== month - 1 || result.getDate() !== day || result.getHours() !== hour || result.getMinutes() !== minute) throw new Error('Invalid or nonexistent local schedule time');
  return result;
}
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
export function calculateAttendance(date: string, checkIn: string, checkOut: string | null, schedule: Schedule): Calculation {
  for (const n of [schedule.requiredMinutes, schedule.graceMinutes, schedule.breakMinutes]) if (!Number.isInteger(n) || n < 0) throw new Error('Schedule durations must be nonnegative whole minutes');
  const start = localScheduled(date, schedule.start);
  const end = localScheduled(date, schedule.end);
  if (end <= start) end.setDate(end.getDate() + 1);
  const arrival = new Date(checkIn);
  if (!Number.isFinite(arrival.getTime())) throw new Error('Invalid check-in');
  const delay = Math.max(0, Math.floor((arrival.getTime() - start.getTime()) / 60000));
  const lateMinutes = delay > schedule.graceMinutes ? delay : 0;
  if (!checkOut) return { totalWorkingMinutes: 0, overtimeMinutes: 0, lateMinutes, earlyDepartureMinutes: 0, status: 'incomplete' };
  const departure = new Date(checkOut);
  if (!Number.isFinite(departure.getTime()) || departure < arrival) throw new Error('Check-out must not be before check-in');
  const totalWorkingMinutes = Math.max(0, Math.floor((departure.getTime() - arrival.getTime()) / 60000) - schedule.breakMinutes);
  return { totalWorkingMinutes, overtimeMinutes: Math.max(0, totalWorkingMinutes-schedule.requiredMinutes), lateMinutes, earlyDepartureMinutes: Math.max(0, Math.floor((end.getTime()-departure.getTime())/60000)), status: lateMinutes > 0 ? 'late' : 'present' };
}
export function attendancePercentage(present: number, expected: number): number | null {
  if (!Number.isInteger(present) || !Number.isInteger(expected) || present < 0 || expected < 0 || present > expected) throw new Error('Invalid attendance totals');
  return expected === 0 ? null : Math.round(present / expected * 1000) / 10;
}
