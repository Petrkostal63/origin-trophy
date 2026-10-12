import { en, type Messages } from "./en.ts";
import { flows, type FlowMessages } from "./flows-en.ts";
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

/**
 * The same discipline for the account and Business onboarding catalogues:
 * `key: value` per line, English (`flows-en.ts`) is the source, and a missing,
 * duplicate, unknown or empty entry throws at import time, so an incomplete
 * language cannot ship and cannot even be loaded by the tests.
 */
export function parseFlows(locale:string, source:string):FlowMessages {
  const result:Record<string,string>={};
  for(const line of source.trim().split("\n")) {
    if(line.trim()==="")continue;
    const split=line.indexOf(":");
    const key=line.slice(0,split).trim(), value=line.slice(split+1).trim();
    if(split<1||!(key in flows)||key in result||!value)throw new Error("Invalid flows translation: "+locale+"/"+key);
    result[key]=value;
  }
  const missing=Object.keys(flows).filter(key=>!(key in result));
  if(missing.length>0)throw new Error("Incomplete flows translation: "+locale+" is missing "+missing.join(", "));
  return result as FlowMessages;
}
