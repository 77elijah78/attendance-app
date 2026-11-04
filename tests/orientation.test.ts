import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createOrientationCoordinator,type OrientationAdapter} from '../src/features/attendance/matrix/orientationCoordinator';
test('orientation controls serialize and restore the exact previous policy',async()=>{
 const calls:string[]=[];let current='portrait-up';const api:OrientationAdapter<string>={async capture(){calls.push('capture');return current},async automatic(){calls.push('auto');current='auto'},async lock(mode){calls.push(mode);current=mode},async restore(prior){calls.push(`restore:${prior}`);current=prior}};
 const coordinator=createOrientationCoordinator(api);const modes:string[]=[];let errors=0;const screen=coordinator.open(m=>modes.push(m),()=>errors++);
 await screen.change('landscape');await screen.change('portrait');await screen.change('auto');await screen.close();
 assert.equal(current,'portrait-up');assert.deepEqual(calls,['capture','auto','landscape','portrait','auto','restore:portrait-up']);assert.deepEqual(modes,['landscape','portrait','auto']);assert.equal(errors,0);
});
test('orientation change queued after a screen is closed is not applied',async()=>{
 const calls:string[]=[];let release:()=>void=()=>{};const waiting=new Promise<void>(r=>{release=r});const api:OrientationAdapter<string>={async capture(){await waiting;calls.push('capture');return 'old'},async automatic(){calls.push('auto')},async lock(){calls.push('lock')},async restore(value){calls.push(`restore:${value}`)}};
 const coordinator=createOrientationCoordinator(api);const screen=coordinator.open(()=>{},()=>{});const pending=screen.change('landscape');const close=screen.close();release();await Promise.all([pending,close]);assert.deepEqual(calls,['capture','restore:old']);
});
test('attendance view selection is retained independently of orientation changes',async()=>{
 const {useMatrixViewState}=await import('../src/features/attendance/matrix/viewState');
 useMatrixViewState.getState().setAnchor('2026-03-20');useMatrixViewState.getState().setSearch('علی');useMatrixViewState.getState().setDepartment('فروش');
 assert.deepEqual([useMatrixViewState.getState().anchor,useMatrixViewState.getState().search,useMatrixViewState.getState().department],['2026-03-20','علی','فروش']);
});
