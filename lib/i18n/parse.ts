import { en, type Messages } from "./en.ts";
/** Compact editable catalogs; reject missing, duplicate and unknown keys at build/test time. */
export function parseCatalog(locale:string, source:string):Messages {
  const result:Record<string,string>={};
  for(const line of source.trim().split("\n")) {
    const split=line.indexOf(":");
    const key=line.slice(0,split).trim(), value=line.slice(split+1).trim();
    if(split<1||!(key in en)||key in result||!value)throw new Error("Invalid translation: "+locale+"/"+key);
    result[key]=value;
  }
  if(Object.keys(result).length!==Object.keys(en).length)throw new Error("Incomplete translation: "+locale);
  return result as Messages;
}
