import * as XLSX from 'xlsx';
import {parseEmployeeInput,type EmployeeInput} from '../../employees/schema';
import {nextNumericCode} from '../../employees/code';
import {fromJalali,latinDigits} from '../../calendar/jalali';
export const fields=['employeeCode','fullName','firstName','lastName','fatherName','nationalId','companyCode','bankAccount','department','jobTitle','phoneNumber','hireDate','notes','isActive'] as const;
export type Field=typeof fields[number];
export type Mapping=Record<Field,number|null>;
export type ImportMode='add'|'update'|'both';
export type Existing=EmployeeInput & {id:string;updatedAt:string};
export type Preview={rowNumber:number;input:EmployeeInput|null;existing:Existing|null;action:'add'|'update'|'skip'|'error';errors:string[];warnings:string[];changes:string[]};
const aliases:Record<Field,string[]>={employeeCode:['employeecode','code','employeenumber','employeeid','personnelnumber','کدپرسنلی','کدکارمند'],fullName:['fullname','name','employeename','نامونامخانوادگی'],firstName:['firstname','givenname','نام'],lastName:['lastname','surname','familyname','نامخانوادگی'],fatherName:['fathername','نامپدر'],nationalId:['nationalid','nationalcode','کدملی'],companyCode:['companycode','کدشرکت'],bankAccount:['bankaccount','accountnumber','شمارهحساب','شمارهحساببانکی'],department:['department','division','بخش'],jobTitle:['jobtitle','title','position','سمت'],phoneNumber:['phonenumber','phone','mobile','تلفن'],hireDate:['hiredate','startdate','تاریخاستخدام'],notes:['notes','note','یادداشت'],isActive:['active','isactive','status','وضعیت']};
const normalize=(s:string)=>s.toLowerCase().replace(/[\s_\-./()]+/g,'');
export const foldCode=(s:string)=>latinDigits(s).trim().replace(/[A-Z]/g,c=>c.toLowerCase());
export function autoMap(headers:string[]):Mapping {const result={} as Mapping;for(const field of fields){const index=headers.findIndex(h=>aliases[field].includes(normalize(h)));result[field]=index<0?null:index}return result;}
const text=(value:unknown)=>value===null||value===undefined?'':String(value).trim();
function day(value:unknown,date1904:boolean):string {if(typeof value==='number'){const d=XLSX.SSF.parse_date_code(value,{date1904});if(!d)return '';return `${String(d.y).padStart(4,'0')}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`;}const date=latinDigits(text(value));const jalali=date.match(/^(1[0-5]\d{2})[\/.-](\d{1,2})[\/.-](\d{1,2})$/);if(jalali){try{return fromJalali(Number(jalali[1]),Number(jalali[2]),Number(jalali[3]))}catch{return date}}return date;}
function active(value:unknown):boolean|null {const s=text(value).toLowerCase();if(!s)return null;if(['1','true','yes','active','فعال'].includes(s))return true;if(['0','false','no','inactive','غیرفعال'].includes(s))return false;return null;}
export function previewImport(rows:unknown[][],mapping:Mapping,existing:Existing[],mode:ImportMode,date1904:boolean,firstDataRow=2):Preview[]{
 const byCode=new Map(existing.map(e=>[foldCode(e.employeeCode),e]));const byNational=new Map(existing.filter(e=>e.nationalId).map(e=>[latinDigits(e.nationalId),e]));const usedCodes=new Set([...byCode.keys(),...rows.map(row=>mapping.employeeCode===null?'':foldCode(text(row[mapping.employeeCode]))) ]);const allocate=()=>{const code=nextNumericCode(usedCodes);usedCodes.add(code);return code};const nationalCounts=new Map<string,number>();for(const row of rows){const id=mapping.nationalId===null?'':latinDigits(text(row[mapping.nationalId]));if(id)nationalCounts.set(id,(nationalCounts.get(id)??0)+1)}const counts=new Map<string,number>();for(const row of rows){const ix=mapping.employeeCode;const code=ix===null?'':foldCode(text(row[ix]));if(code)counts.set(code,(counts.get(code)??0)+1);}const nameCount=new Map<string,number>();
 for(const e of existing){const k=normalize(`${e.firstName} ${e.lastName}`);nameCount.set(k,(nameCount.get(k)??0)+1);}
 const result=rows.map((row,index)=>{
  const get=(key:Field):unknown=>mapping[key]===null?'':row[mapping[key]!]??'';
  if(row.every(value=>text(value)===''))return {rowNumber:index+firstDataRow,input:null,existing:null,action:'skip' as const,errors:[],warnings:[],changes:[]};
  const code=text(get('employeeCode'));const codeKey=foldCode(code);const national=latinDigits(text(get('nationalId')));const codeMatch=byCode.get(codeKey);const idMatch=byNational.get(national);const prior=codeMatch??idMatch??null;const errors:string[]=[];const warnings:string[]=[];if(codeMatch&&idMatch&&codeMatch.id!==idMatch.id)errors.push('کد کارمند و کد ملی به دو فرد متفاوت تعلق دارند.');if(national&&(nationalCounts.get(national)??0)>1)errors.push('کد ملی در فایل تکراری است.');if(code&&idMatch&&!codeMatch&&foldCode(idMatch.employeeCode)!==codeKey)errors.push('کد کارمند با پروندهٔ کد ملی یکسان نیست.');
  if(codeKey&&(counts.get(codeKey)??0)>1)errors.push('Duplicate employee code in this workbook.');
  const full=text(get('fullName'));const parts=full.split(/\s+/).filter(Boolean);
  const first=text(get('firstName'))||(full?parts[0]??'':prior?.firstName??'');
  const last=text(get('lastName'))||(full?parts.slice(1).join(' '):prior?.lastName??'');
  const state=active(get('isActive'));if(text(get('isActive'))&&state===null)errors.push('Active must be true/false, yes/no, 1/0 or active/inactive.');
  const candidate={employeeCode:prior?.employeeCode??(code||allocate()),firstName:first,lastName:last,fatherName:text(get('fatherName'))||prior?.fatherName||'',nationalId:national||prior?.nationalId||'',companyCode:text(get('companyCode'))||prior?.companyCode||'',bankAccount:text(get('bankAccount'))||prior?.bankAccount||'',department:text(get('department'))||prior?.department||'',jobTitle:text(get('jobTitle'))||prior?.jobTitle||'',phoneNumber:text(get('phoneNumber'))||prior?.phoneNumber||'',hireDate:day(get('hireDate'),date1904)||prior?.hireDate||'',notes:text(get('notes'))||prior?.notes||'',isActive:state??prior?.isActive??true};
  const parsed=parseEmployeeInput(candidate,prior?.employeeCode);if(!parsed.success)errors.push(...parsed.error.issues.map(i=>`${String(i.path[0])}: ${i.message}`));
  for(const field of ['nationalId','companyCode','bankAccount'] as const)if(typeof get(field)==='number')warnings.push(`${field}: مقدار عددی است؛ ممکن است صفرهای ابتدا حذف شده باشند.`);
  if(typeof get('employeeCode')==='number')warnings.push('Numeric code: Excel may already have removed leading zeros.');
  const nameKey=normalize(`${first} ${last}`);if(nameCount.has(nameKey)&&(!prior||normalize(`${prior.firstName} ${prior.lastName}`)!==nameKey))warnings.push('A different employee may have the same name.');
  if(candidate.phoneNumber&&existing.some(e=>e.id!==prior?.id&&e.phoneNumber&&e.phoneNumber===candidate.phoneNumber))warnings.push('Phone number matches another employee.');
  const changes=prior?(['firstName','lastName','fatherName','nationalId','companyCode','bankAccount','department','jobTitle','phoneNumber','hireDate','notes','isActive'] as const).filter(key=>prior[key]!==candidate[key]).map(key=>`${key}: ${String(prior[key])||'∅'} → ${String(candidate[key])||'∅'}`):[];
  const action:Preview['action']=errors.length?'error':prior?(mode==='add'?'skip':changes.length?'update':'skip'):(mode==='update'?'skip':'add');
  return {rowNumber:index+firstDataRow,input:parsed.success?parsed.data:null,existing:prior,action,errors,warnings,changes};
 });
 const names=new Map<string,number>();const phones=new Map<string,number>();
 for(const row of result){if(!row.input)continue;const name=normalize(`${row.input.firstName} ${row.input.lastName}`);names.set(name,(names.get(name)??0)+1);if(row.input.phoneNumber)phones.set(row.input.phoneNumber,(phones.get(row.input.phoneNumber)??0)+1);}
 for(const row of result){if(!row.input)continue;if((names.get(normalize(`${row.input.firstName} ${row.input.lastName}`))??0)>1)row.warnings.push('Another row in this workbook has the same name.');if(row.input.phoneNumber&&(phones.get(row.input.phoneNumber)??0)>1)row.warnings.push('Another row in this workbook has the same phone number.');}
 return result;
}
