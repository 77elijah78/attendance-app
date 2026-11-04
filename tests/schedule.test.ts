import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {decodeSchedule,initialSchedule,scheduleSchema,scheduleSnapshot} from '../src/features/settings/schedule';
import {calculateAttendance} from '../src/features/attendance/calculations';
test('default schedule validates and preserves independent attendance snapshots',()=>{
 const config=decodeSchedule(JSON.stringify(initialSchedule));const snapshot=scheduleSnapshot(config);config.start='10:00';assert.equal(snapshot.start,'09:00');
 const start=new Date('2026-05-01T09:00:00').toISOString();const end=new Date('2026-05-01T17:00:00').toISOString();assert.equal(calculateAttendance('2026-05-01',start,end,snapshot).totalWorkingMinutes,420);
});
test('schedule rejects malformed persisted settings and invalid rules',()=>{
 assert.throws(()=>decodeSchedule('{bad'));assert.throws(()=>decodeSchedule(JSON.stringify({...initialSchedule,start:'25:00'})));
 assert.equal(scheduleSchema.safeParse({...initialSchedule,end:initialSchedule.start}).success,false);
 assert.equal(scheduleSchema.safeParse({...initialSchedule,workingDays:[1,1]}).success,false);
 assert.equal(scheduleSchema.safeParse({...initialSchedule,workingDays:[]}).success,false);
 assert.equal(scheduleSchema.safeParse({...initialSchedule,graceMinutes:-1}).success,false);
});
