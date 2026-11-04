import {localDate} from '../calculations';
export type WeekStart=0|1|2|3|4|5|6;
/** Parse in local time at noon to avoid UTC date drift and midnight DST transitions. */
export function parseLocalDay(value:string):Date {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error('Expected YYYY-MM-DD');
  const [y,m,d]=value.split('-').map(Number);const date=new Date(y,m-1,d,12,0,0,0);
  if(date.getFullYear()!==y||date.getMonth()!==m-1||date.getDate()!==d)throw new Error('Invalid local date');return date;
}
export function addDays(value:string,days:number):string{const d=parseLocalDay(value);d.setDate(d.getDate()+days);return localDate(d);}
export function weekStart(value:string,firstDay:WeekStart):string{const d=parseLocalDay(value);return addDays(value,-((d.getDay()-firstDay+7)%7));}
export function weekDates(value:string,firstDay:WeekStart):string[]{const start=weekStart(value,firstDay);return Array.from({length:7},(_,i)=>addDays(start,i));}
export function defaultWeekStart(locale:string):WeekStart{return /^fa(?:-|$)/i.test(locale)?6:1;}
