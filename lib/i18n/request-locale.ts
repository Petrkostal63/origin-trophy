import { chooseLocale, type Locale } from "./locales.ts";

const LANGUAGE_COOKIE="ot-language";

function cookieValue(request:Request,name:string):string|undefined {
  const header=request.headers.get("cookie");
  if(!header)return undefined;
  for(const part of header.split(";")){
    const separator=part.indexOf("=");
    if(separator<0)continue;
    if(part.slice(0,separator).trim()!==name)continue;
    const raw=part.slice(separator+1).trim();
    if(!raw)return undefined;
    try{return decodeURIComponent(raw);}catch{return raw;}
  }
  return undefined;
}

/**
 * Pure Request-based counterpart to getLanguage().
 *
 * API/domain handlers cannot use next/headers, and legal evidence must not trust
 * a locale claimed in a JSON body. Resolve it from the same preference cookie
 * and Accept-Language inputs the server-rendered UI uses.
 */
export function requestLocale(request:Request):Locale {
  return chooseLocale(cookieValue(request,LANGUAGE_COOKIE),request.headers.get("accept-language")??"");
}
