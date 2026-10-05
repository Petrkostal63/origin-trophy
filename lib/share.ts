/**
 * Sharing a page the simplest way each network allows: its own share link,
 * opened by the visitor. Nothing is ever posted by Origin Trophy itself.
 * Instagram and TikTok have no such link; on a phone they are reached through
 * the system's share sheet (components/share-bar.tsx), with the card image.
 */
export type Network="x"|"facebook"|"linkedin"|"whatsapp";

export function shareLinks(url:string,text:string):{network:Network;label:string;href:string}[] {
  const address=encodeURIComponent(url), words=encodeURIComponent(text);
  return [
    {network:"x",label:"X",href:`https://twitter.com/intent/tweet?text=${words}&url=${address}`},
    {network:"facebook",label:"Facebook",href:`https://www.facebook.com/sharer/sharer.php?u=${address}`},
    {network:"linkedin",label:"LinkedIn",href:`https://www.linkedin.com/sharing/share-offsite/?url=${address}`},
    {network:"whatsapp",label:"WhatsApp",href:`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`},
  ];
}

export type ShareNavigator={canShare?:(data:ShareData)=>boolean;share?:(data:ShareData)=>Promise<void>};
export type ShareOutcome="files"|"link"|"aborted"|"unsupported";

const closed=(error:unknown)=>(error as {name?:unknown}|null)?.name==="AbortError";

/**
 * What one tap tries, in order: the card image, already prepared, where the
 * device can share files; then - when that is not possible, or fails for any
 * reason but the person closing the sheet - the link itself. "unsupported"
 * leaves copying the address to the caller.
 */
export async function shareFlow(nav:ShareNavigator,data:{file:File|null;title:string;text:string;url:string}):Promise<ShareOutcome> {
  if(data.file&&nav.share&&nav.canShare?.({files:[data.file]})){
    try { await nav.share({files:[data.file],text:`${data.text} ${data.url}`}); return "files"; }
    catch(error) { if(closed(error))return "aborted"; }
  }
  if(nav.share){
    try { await nav.share({title:data.title,text:data.text,url:data.url}); return "link"; }
    catch(error) { if(closed(error))return "aborted"; }
  }
  return "unsupported";
}
