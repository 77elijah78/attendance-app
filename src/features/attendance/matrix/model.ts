export type MatrixStatus='present'|'absent'|'on_leave';
export type MatrixRecord={id:string;employeeId:string;attendanceDate:string;status:string;checkInTime:string|null;checkOutTime:string|null;totalWorkingMinutes:number;overtimeMinutes:number;lateMinutes:number;earlyDepartureMinutes:number;notes:string;source:string;scheduleSnapshot:string|null;createdAt:string;updatedAt:string};
export function matrixStatus(record:MatrixRecord|null):MatrixStatus|null {
  if(!record)return null;
  if(record.status==='present'||record.status==='late'||(record.status==='incomplete'&&!!record.checkInTime))return 'present';
  if(record.status==='absent')return 'absent';
  if(record.status==='on_leave')return 'on_leave';
  return null;
}
export function matrixEditable(record:MatrixRecord|null):boolean {
  if(!record)return true;
  return (record.status==='present'||record.status==='absent'||record.status==='on_leave') && !record.checkInTime&&!record.checkOutTime&&!record.scheduleSnapshot&&!record.notes && record.totalWorkingMinutes===0&&record.overtimeMinutes===0&&record.lateMinutes===0&&record.earlyDepartureMinutes===0;
}
export function nextStatus(status:MatrixStatus|null):MatrixStatus|null{return status===null?'present':status==='present'?'absent':status==='absent'?'on_leave':null;}
export function displayStatus(record:MatrixRecord|null):string {const status=matrixStatus(record);return status==='present'?'ح':status==='absent'?'غ':status==='on_leave'?'د':record?'•':'—';}
