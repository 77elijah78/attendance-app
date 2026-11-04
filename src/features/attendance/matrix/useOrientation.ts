import {useCallback,useRef,useState} from 'react';
import {useFocusEffect} from 'expo-router';
import * as Orientation from 'expo-screen-orientation';
import {createOrientationCoordinator,type OrientationMode} from './orientationCoordinator';
export type {OrientationMode} from './orientationCoordinator';
const coordinator=createOrientationCoordinator<Orientation.PlatformOrientationInfo>({
 capture:()=>Orientation.getPlatformOrientationLockAsync(),
 automatic:()=>Orientation.unlockAsync(),
 async lock(mode){const lock=mode==='portrait'?Orientation.OrientationLock.PORTRAIT_UP:Orientation.OrientationLock.LANDSCAPE;if(!await Orientation.supportsOrientationLockAsync(lock))throw new Error('Unsupported orientation');await Orientation.lockAsync(lock)},
 restore:previous=>Orientation.lockPlatformAsync(previous),
});
export function useAttendanceOrientation(){
 const [mode,setMode]=useState<OrientationMode>('auto');const [orientationError,setOrientationError]=useState(false);
 const session=useRef<ReturnType<typeof coordinator.open>|null>(null);
 useFocusEffect(useCallback(()=>{setMode('auto');setOrientationError(false);const current=coordinator.open(value=>{setMode(value);setOrientationError(false)},()=>setOrientationError(true));session.current=current;return()=>{session.current=null;void current.close()}},[]));
 const change=useCallback((next:OrientationMode)=>{void session.current?.change(next)},[]);
 return {mode,change,orientationError};
}
