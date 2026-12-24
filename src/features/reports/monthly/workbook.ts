import JSZip from 'jszip';
import {fromJalali,monthLength,monthNames,persianDigits} from '../../calendar/jalali';

export type MonthlyEmployee={id:string;firstName:string;lastName:string;nationalId:string|null;bankAccount:string};
export type MonthlyRecord={employeeId:string;attendanceDate:string;status:string;checkInTime:string|null};
export type MonthlyOptions={year:number;month:number;perSheet:number;gap:number;includeEmpty:boolean;header:string;footer:string;exportDate:string};

function mark(row:MonthlyRecord):string {
  if(row.status==='present'||row.status==='late'||(row.status==='incomplete'&&row.checkInTime))return 'ح';
  if(row.status==='absent')return 'غ';
  if(row.status==='on_leave')return 'د';
  return '•';
}
function printText(value:string,o:MonthlyOptions){
  return value.replace(/&/g,'&&').replace(/\{page\}/g,'&P').replace(/\{pages\}/g,'&N').replace(/\{date\}/g,o.exportDate).replace(/\{month\}/g,`${monthNames[o.month-1]} ${persianDigits(o.year)}`);
}

export function validateMonthly(o:MonthlyOptions){
  if(!Number.isInteger(o.year)||o.year<1200||o.year>1600||!Number.isInteger(o.month)||o.month<1||o.month>12)throw new Error('سال یا ماه شمسی معتبر نیست.');
  if(!Number.isInteger(o.perSheet)||o.perSheet<1||o.perSheet>500)throw new Error('تعداد کارکنان هر برگه باید بین ۱ و ۵۰۰ باشد.');
  if(!Number.isInteger(o.gap)||o.gap<0||o.gap>20)throw new Error('فاصلهٔ جدول‌ها باید بین ۰ و ۲۰ ستون باشد.');
}

/* ------------------------------------------------------------------------
 * Hermes-safe OOXML writer.
 *
 * exceljs's browser bundle (and its bundled "buffer" polyfill) crashes the
 * Hermes JS engine with "RangeError: Maximum call stack size exceeded
 * (native stack depth)". This writer produces the same kind of styled,
 * print-oriented XLSX directly from OOXML strings and a plain ZIP container
 * (jszip), so it runs identically on Hermes, JSC and V8.
 * ------------------------------------------------------------------------ */

const escapeXml=(s:string):string=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');

function columnName(index:number):string{
  let n=index;let s='';
  while(n>0){s=String.fromCharCode(65+(n-1)%26)+s;n=Math.floor((n-1)/26)}
  return s;
}

type CellSpec={col:number;style:number;value:string|number|null};

function cellXml(cell:CellSpec,row:number):string{
  const ref=`${columnName(cell.col)}${row}`;
  if(cell.value===null||cell.value===undefined)return `<c r="${ref}" s="${cell.style}"/>`;
  if(typeof cell.value==='number')return `<c r="${ref}" s="${cell.style}"><v>${cell.value}</v></c>`;
  return `<c r="${ref}" s="${cell.style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
}

function rowXml(cells:CellSpec[],row:number):string{
  const ordered=[...cells].sort((a,b)=>a.col-b.col);
  return `<row r="${row}" ht="23" customHeight="1">${ordered.map(c=>cellXml(c,row)).join('')}</row>`;
}

function columnXml(widths:(number|undefined)[],lastCol:number):string{
  const parts:string[]=[];
  for(let col=1;col<=lastCol;col++){
    const width=widths[col];
    if(width!==undefined)parts.push(`<col min="${col}" max="${col}" width="${width}" customWidth="1"/>`);
  }
  return parts.join('');
}

const STYLE_HEADER=1;const STYLE_BODY=2;const STYLE_BODY_TEXT=3;

const stylesXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="49" formatCode="@"/></numFmts><fonts count="3"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/><scheme val="minor"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF172638"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF315F99"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFB8C5D4"/></left><right style="thin"><color rgb="FFB8C5D4"/></right><top style="thin"><color rgb="FFB8C5D4"/></top><bottom style="thin"><color rgb="FFB8C5D4"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" readingOrder="2"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" readingOrder="2"/></xf><xf numFmtId="49" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" readingOrder="2"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/></styleSheet>`;

const themeXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Office Theme"><a:themeElements><a:clrScheme name="Office"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Office"><a:majorFont><a:latin typeface="Cambria"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;

const coreXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Attendance monthly report</dc:title></cp:coreProperties>`;

const appXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Attendance Ledger</Application></Properties>`;

export async function monthlyWorkbook(employees:MonthlyEmployee[],records:MonthlyRecord[],o:MonthlyOptions):Promise<Uint8Array>{
  validateMonthly(o);
  const length=monthLength(o.year,o.month);
  const dates=Array.from({length},(_,i)=>fromJalali(o.year,o.month,i+1));
  const dayIndex=new Map(dates.map((date,index)=>[date,index]));
  const byEmployee=new Map<string,Map<number,string>>();
  for(const record of records){
    const day=dayIndex.get(record.attendanceDate);
    if(day===undefined)continue;
    let entry=byEmployee.get(record.employeeId);
    if(!entry){entry=new Map();byEmployee.set(record.employeeId,entry)}
    entry.set(day,mark(record));
  }
  const selected=employees.filter(e=>o.includeEmpty||byEmployee.has(e.id));
  const daily=['نام','نام خانوادگی','کد ملی',...dates.map((_,i)=>persianDigits(i+1))];
  const summary=['نام','نام خانوادگی','کد ملی','تعداد ح','تعداد د','شماره حساب'];
  const summaryStart=daily.length+o.gap+1;
  const lastCol=summaryStart+summary.length-1;
  const widths:(number|undefined)[]=new Array(lastCol+1);
  for(let col=1;col<=daily.length;col++)widths[col]=col===1?15:col===2?19:col===3?17:5;
  for(let col=0;col<o.gap;col++)widths[daily.length+col+1]=3;
  [15,19,17,10,10,24].forEach((width,i)=>{widths[summaryStart+i]=width});
  const headerText=printText(o.header,o);
  const footerText=printText(o.footer,o);
  const sheetCount=Math.max(1,Math.ceil(selected.length/o.perSheet));
  const sheets:{name:string;xml:string}[]=[];
  for(let page=0;page<sheetCount;page++){
    const sheetName=`برگه ${page+1}`;
    const subset=selected.slice(page*o.perSheet,(page+1)*o.perSheet);
    // Header row: identity + day headers on the left, summary headers on the right.
    const headerCells:CellSpec[]=[];
    daily.forEach((value,i)=>headerCells.push({col:i+1,style:STYLE_HEADER,value}));
    summary.forEach((value,i)=>headerCells.push({col:summaryStart+i,style:STYLE_HEADER,value}));
    const rows=[rowXml(headerCells,1)];
    subset.forEach((employee,index)=>{
      const r=index+2;
      const statuses=byEmployee.get(employee.id);
      const cells:CellSpec[]=[];
      const identity=[employee.firstName,employee.lastName,employee.nationalId??''];
      identity.forEach((value,i)=>{
        cells.push({col:i+1,style:i===2?STYLE_BODY_TEXT:STYLE_BODY,value});
        cells.push({col:summaryStart+i,style:i===2?STYLE_BODY_TEXT:STYLE_BODY,value});
      });
      let present=0,leave=0;
      for(let d=0;d<length;d++){
        const value=statuses?.get(d);
        if(value){
          cells.push({col:d+4,style:STYLE_BODY,value});
          if(value==='ح')present++;
          if(value==='د')leave++;
        }else{
          cells.push({col:d+4,style:STYLE_BODY,value:null});
        }
      }
      cells.push({col:summaryStart+3,style:STYLE_BODY,value:present});
      cells.push({col:summaryStart+4,style:STYLE_BODY,value:leave});
      cells.push({col:summaryStart+5,style:STYLE_BODY_TEXT,value:employee.bankAccount});
      rows.push(rowXml(cells,r));
    });
    const lastRow=subset.length+1;
    const headerFooter=(headerText||footerText)
      ?`<headerFooter>${headerText?`<oddHeader>${escapeXml(headerText)}</oddHeader>`:''}${footerText?`<oddFooter>${escapeXml(footerText)}</oddFooter>`:''}</headerFooter>`
      :'';
    const xml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">\n<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>\n<dimension ref="A1:${columnName(lastCol)}${lastRow}"/>\n<sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews>\n<cols>${columnXml(widths,lastCol)}</cols>\n<sheetData>${rows.join('')}</sheetData>\n<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>\n<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>\n${headerFooter}\n</worksheet>`;
    sheets.push({name:sheetName,xml});
  }
  const contentTypes=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`;
  const rootRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const workbookXml=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s,i)=>`<sheet name="${escapeXml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><definedNames>${sheets.map((s,i)=>`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${escapeXml(s.name.replace(/'/g,"''"))}'!$1:$1</definedName>`).join('')}</definedNames><calcPr calcId="171027"/></workbook>`;
  const workbookRels=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId${sheets.length+2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`;
  const zip=new JSZip();
  zip.file('[Content_Types].xml',contentTypes);
  zip.file('_rels/.rels',rootRels);
  zip.file('xl/workbook.xml',workbookXml);
  zip.file('xl/_rels/workbook.xml.rels',workbookRels);
  sheets.forEach((s,i)=>zip.file(`xl/worksheets/sheet${i+1}.xml`,s.xml));
  zip.file('xl/styles.xml',stylesXml);
  zip.file('xl/theme/theme1.xml',themeXml);
  zip.file('docProps/core.xml',coreXml);
  zip.file('docProps/app.xml',appXml);
  return await zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
