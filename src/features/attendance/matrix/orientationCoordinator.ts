export type OrientationMode='auto'|'portrait'|'landscape';
export type OrientationAdapter<P>={capture:()=>Promise<P>;automatic:()=>Promise<void>;lock:(mode:Exclude<OrientationMode,'auto'>)=>Promise<void>;restore:(previous:P)=>Promise<void>};
/** Serializes mode changes and restores the exact prior platform policy on blur. */
export function createOrientationCoordinator<P>(adapter:OrientationAdapter<P>){
 let queue:Promise<void>=Promise.resolve();
 const enqueue=(work:()=>Promise<void>)=>{const next=queue.catch(()=>undefined).then(work);queue=next;return next};
 return {
  open(onMode:(mode:OrientationMode)=>void,onError:()=>void){
   let active=true;let captured=false;let previous:P;
   enqueue(async()=>{previous=await adapter.capture();captured=true;if(active)await adapter.automatic()}).catch(()=>{if(active)onError()});
   return {
    change(mode:OrientationMode){return enqueue(async()=>{if(!active)return;if(mode==='auto')await adapter.automatic();else await adapter.lock(mode);if(active)onMode(mode)}).catch(()=>{if(active)onError()})},
    close(){active=false;return enqueue(async()=>{if(captured)await adapter.restore(previous)}).catch(()=>undefined)},
   };
  },
 };
}
