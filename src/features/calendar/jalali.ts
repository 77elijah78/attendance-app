import {isValidJalaaliDate,toGregorian,toJalaali,jalaaliMonthLength} from 'jalaali-js';
import {parseLocalDay} from '../attendance/matrix/week';

export const monthNames=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'] as const;
export const weekdayNames=['یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه','شنبه'] as const;
export const weekdayShort=['ی','د','س','چ','پ','ج','ش'] as const;
const faDigits='۰۱۲۳۴۵۶۷۸۹';
export function persianDigits(value:string|number):string{return String(value).replace(/[0-9]/g,c=>faDigits[Number(c)]);}
export function latinDigits(value:string):string{return value.replace(/[۰-۹٠-٩]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x6f0?n-0x6f0:n-0x660)});}
export function toJalali(iso:string){const d=parseLocalDay(iso);return toJalaali(d.getFullYear(),d.getMonth()+1,d.getDate());}
export function fromJalali(year:number,month:number,day:number):string {if(!isValidJalaaliDate(year,month,day))throw new Error('Invalid Jalali date');const {gy,gm,gd}=toGregorian(year,month,day);return `${String(gy).padStart(4,'0')}-${String(gm).padStart(2,'0')}-${String(gd).padStart(2,'0')}`;}
export function formatJalali(iso:string,withMonthName=false):string {const {jy,jm,jd}=toJalali(iso);return withMonthName?`${persianDigits(jd)} ${monthNames[jm-1]} ${persianDigits(jy)}`:persianDigits(`${jy}/${String(jm).padStart(2,'0')}/${String(jd).padStart(2,'0')}`);}
export function formatJalaliSafe(iso:string,withMonthName=false):string {try{return formatJalali(iso,withMonthName)}catch{return iso}}
export function jalaliDay(iso:string):string{return persianDigits(toJalali(iso).jd);}
export function weekday(iso:string):string{return weekdayNames[parseLocalDay(iso).getDay()];}
export function monthLength(year:number,month:number):number{return jalaaliMonthLength(year,month);}
