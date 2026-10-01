import { ARRIVAL_DURATION_MS } from "./arrival-timeline.ts";

/** The arrival advances only on running frames; resuming never counts paused wall time. */
export function createArrivalClock({requestFrame,cancelFrame,onTick,onFinish}:{
  requestFrame:(callback:(now:number)=>void)=>number;cancelFrame:(id:number)=>void;
  onTick:(elapsed:number)=>void;onFinish:()=>void;
}) {
  let frame=0,last:number|undefined,elapsed=0,started=false,paused=false,finished=false,disposed=false;
  const stop=()=>{cancelFrame(frame);frame=0;last=undefined;};
  const schedule=()=>{if(started&&!paused&&!finished&&!disposed&&!frame)frame=requestFrame(tick);};
  const finish=()=>{if(finished||disposed)return;finished=true;stop();onFinish();};
  const tick=(now:number)=>{
    frame=0;
    if(paused||finished||disposed)return;
    if(last!==undefined)elapsed+=Math.max(0,now-last);
    last=now;onTick(Math.min(elapsed,ARRIVAL_DURATION_MS));
    if(elapsed>=ARRIVAL_DURATION_MS)finish();else schedule();
  };
  return {
    start(){if(disposed||finished)return;started=true;schedule();},
    setPaused(value:boolean){if(value===paused)return;paused=value;stop();schedule();},
    finish,
    dispose(){disposed=true;stop();},
  };
}
