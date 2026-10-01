import type { Readable } from "node:stream";

/** Only these deliberately authored messages may reach the bootstrap terminal. */
export class BootstrapError extends Error {}
export class BootstrapCancelled extends BootstrapError {
  constructor() { super("Bootstrap cancelled."); }
}

type SecretInput=Pick<Readable,"on"|"off">&{
  isTTY:boolean;isRaw:boolean;setRawMode:(raw:boolean)=>unknown;
  isPaused:()=>boolean;pause:()=>unknown;resume:()=>unknown;
};
type SecretOutput={write:(text:string)=>unknown};

/** Echo-free UTF-8 input; restores the caller's terminal and listeners on every exit. */
export function readSecret(prompt:string,input:SecretInput=process.stdin,output:SecretOutput=process.stdout):Promise<string> {
  if(!input.isTTY)return Promise.reject(new BootstrapError("Refusing to read a password from a pipe: run this in a terminal"));
  return new Promise((resolve,reject)=>{
    const wasRaw=input.isRaw,wasPaused=input.isPaused();
    const decoder=new TextDecoder("utf-8",{fatal:true});
    const segmenter=new Intl.Segmenter(undefined,{granularity:"grapheme"});
    let value="",finished=false;
    const cleanup=()=>{
      input.off("data",onData);input.off("end",onEnd);input.off("error",onError);
      try { input.setRawMode(wasRaw); }
      finally { if(wasPaused)input.pause();else input.resume(); }
    };
    const finish=(error?:BootstrapError)=>{
      if(finished)return;
      finished=true;
      try {cleanup();output.write("\n");}
      catch {value="";reject(new BootstrapError("Could not restore the terminal"));return;}
      if(error) {value="";reject(error);} else {const result=value;value="";resolve(result);}
    };
    const onData=(chunk:Buffer|string)=>{
      let decoded:string;
      try {decoded=typeof chunk==="string"?chunk:decoder.decode(chunk,{stream:true});}
      catch {
        finish(typeof chunk!=="string"&&chunk.includes(3)?new BootstrapCancelled()
          :new BootstrapError("Terminal input is not valid UTF-8"));
        return;
      }
      for(const character of decoded) {
        if(character==="\u0003") {finish(new BootstrapCancelled());return;}
        if(character==="\r"||character==="\n") {finish();return;}
        if(character==="\u007f"||character==="\b") {
          const graphemes=Array.from(segmenter.segment(value));
          value=graphemes.length?value.slice(0,graphemes[graphemes.length-1].index):"";
        } else if(character>=" "&&character!=="\u001b")value+=character;
      }
    };
    const onEnd=()=>finish(new BootstrapError("Terminal input ended before confirmation"));
    const onError=()=>finish(new BootstrapError("Could not read terminal input"));
    try {
      output.write(prompt);input.setRawMode(true);
      input.on("data",onData);input.on("end",onEnd);input.on("error",onError);input.resume();
    } catch {finish(new BootstrapError("Could not read terminal input"));}
  });
}
