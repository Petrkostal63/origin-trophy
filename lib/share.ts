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

/**
 * Origin Trophy's own profiles, shown as "follow" links once they exist.
 * Empty until the accounts are real: no link to a profile that is not there.
 */
export const SOCIAL_PROFILES:readonly {network:string;url:string}[]=[];

const HOSTS:Record<string,string[]>={
  instagram:["instagram.com","www.instagram.com"], tiktok:["tiktok.com","www.tiktok.com"],
  facebook:["facebook.com","www.facebook.com"], x:["x.com","twitter.com"],
  linkedin:["linkedin.com","www.linkedin.com"], youtube:["youtube.com","www.youtube.com"],
};
const NAMES:Record<string,string>={instagram:"Instagram",tiktok:"TikTok",facebook:"Facebook",x:"X",linkedin:"LinkedIn",youtube:"YouTube"};

/** The profiles that may be linked: a known network, on that network's own https address. */
export function followLinks(profiles:readonly {network:string;url:string}[]):{network:string;label:string;href:string}[] {
  return profiles.flatMap(({network,url})=>{
    try {
      const address=new URL(url);
      return address.protocol==="https:"&&HOSTS[network]?.includes(address.hostname)?[{network,label:NAMES[network],href:address.href}]:[];
    } catch { return []; }
  });
}
