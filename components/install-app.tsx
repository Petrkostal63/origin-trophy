"use client";
import { useEffect,useState,useSyncExternalStore } from "react";
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:"accepted"|"dismissed"}>};
function subscribeInstalled(notify:()=>void) {
  const media=window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change",notify);window.addEventListener("appinstalled",notify);
  return ()=>{media.removeEventListener("change",notify);window.removeEventListener("appinstalled",notify);};
}
const noSubscription=()=>()=>{};
export function InstallApp() {
  const [event,setEvent]=useState<InstallEvent|null>(null);
  const [message,setMessage]=useState("");
  const installed=useSyncExternalStore(subscribeInstalled,()=>window.matchMedia("(display-mode: standalone)").matches||Boolean((navigator as Navigator&{standalone?:boolean}).standalone),()=>false);
  const ios=useSyncExternalStore(noSubscription,()=>/iPad|iPhone|iPod/.test(navigator.userAgent),()=>false);
  useEffect(()=>{
    const capture=(e:Event)=>{e.preventDefault();setEvent(e as InstallEvent);};
    const completed=()=>{setEvent(null);};
    window.addEventListener("beforeinstallprompt",capture);
    window.addEventListener("appinstalled",completed);
    if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>setMessage("App installation is temporarily unavailable."));
    return ()=>{window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",completed);};
  },[]);
  if(installed||(!event&&!ios))return null;
  async function install(){
    if(!event){setMessage("In Safari, open Share, then choose Add to Home Screen.");return;}
    try {await event.prompt();const choice=await event.userChoice;setEvent(null);setMessage(choice.outcome==="accepted"?"Origin Trophy is being added to your device.":"You can install later from your browser menu.");}
    catch {setMessage("Use your browser menu to add Origin Trophy to your home screen.");}
  }
  return <section className="install-strip"><div><span>KEEP ORIGIN CLOSE</span><p>Add Origin Trophy to your phone.</p></div><button type="button" className="nav-cta" onClick={install}>Add to home screen</button><p role="status">{message}</p></section>;
}
