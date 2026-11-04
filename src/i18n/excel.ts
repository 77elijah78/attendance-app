import {fa} from './fa';
import {formatJalaliSafe} from '../features/calendar/jalali';
const known:Record<string,string>={
 'Duplicate employee code in this workbook.':'کد کارمند در فایل تکراری است.',
 'Active must be true/false, yes/no, 1/0 or active/inactive.':'وضعیت فعالیت باید فعال، غیرفعال، true، false، yes، no، ۱ یا ۰ باشد.',
 'Numeric code: Excel may already have removed leading zeros.':'کد عددی است؛ ممکن است اکسل صفرهای ابتدای آن را حذف کرده باشد.',
 'A different employee may have the same name.':'ممکن است کارمند دیگری همین نام را داشته باشد.',
 'Phone number matches another employee.':'شماره تلفن با کارمند دیگری یکسان است.',
 'Another row in this workbook has the same name.':'ردیف دیگری در فایل همین نام را دارد.',
 'Another row in this workbook has the same phone number.':'ردیف دیگری در فایل همین شماره تلفن را دارد.',
};
export function importNotice(value:string):string {if(known[value])return known[value];const match=value.match(/^([A-Za-z]+): (.*)$/);if(match){const label=(fa.excel.fields as Record<string,string>)[match[1]]??match[1];return `${label}: ${match[2]}`;}return value;}
export function importChange(value:string):string {const index=value.indexOf(':');if(index<0)return value;const key=value.slice(0,index);let rest=value.slice(index);if(key==='hireDate')rest=rest.replace(/\d{4}-\d{2}-\d{2}/g,date=>formatJalaliSafe(date));if(key==='isActive')rest=rest.replace(/\btrue\b/g,fa.people.active).replace(/\bfalse\b/g,fa.people.inactive);return `${(fa.excel.fields as Record<string,string>)[key]??key}${rest}`;}
