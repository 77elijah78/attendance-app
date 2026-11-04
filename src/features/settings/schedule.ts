import {z} from 'zod';
import type {Schedule} from '../attendance/calculations';

const time=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/,'Use 24-hour HH:MM format');
export const scheduleSchema=z.object({
  start:time,end:time,
  requiredMinutes:z.number().int().min(0).max(1440),
  graceMinutes:z.number().int().min(0).max(1440),
  breakMinutes:z.number().int().min(0).max(1440),
  workingDays:z.array(z.number().int().min(0).max(6)).min(1).max(7).refine(days=>new Set(days).size===days.length,'Working days must be unique'),
}).strict().refine(s=>s.start!==s.end,{path:['end'],message:'Start and end must differ'});
export type ScheduleSetting=z.infer<typeof scheduleSchema>;
export const initialSchedule:ScheduleSetting={start:'09:00',end:'17:00',requiredMinutes:420,graceMinutes:5,breakMinutes:60,workingDays:[1,2,3,4,5]};
export function decodeSchedule(value:string):ScheduleSetting {
  try{return scheduleSchema.parse(JSON.parse(value));}catch{throw new Error('Saved work schedule is invalid; it was not applied.');}
}
export function scheduleSnapshot(config:ScheduleSetting):Schedule {return {start:config.start,end:config.end,requiredMinutes:config.requiredMinutes,graceMinutes:config.graceMinutes,breakMinutes:config.breakMinutes};}
