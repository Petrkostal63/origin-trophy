import { useSyncExternalStore } from "react";

/**
 * The company name a visitor types to picture themselves on the board, shared by
 * every picture on the page that would one day carry a company's name: the
 * podium's plate, the next Founding Ten seat, the share card, the company page,
 * the map, the phone.
 *
 * It lives in this one variable of this tab's JavaScript and nowhere else.
 * Nothing here stores it, sends it or publishes it, a reload forgets it, and so
 * does every page change - the site navigates with whole page loads. Every
 * picture that shows it marks itself as a preview in the picture itself, so no
 * screenshot of one can pass for a listing.
 */
export const PREVIEW_NAME_LIMIT=40;

let current="";
const listeners=new Set<()=>void>();

/** What a typed name is shown as: trimmed, inner spaces collapsed, at most 40 characters. */
export function normalizePreviewName(raw:string):string {
  return [...raw.trim().replace(/\s+/g," ")].slice(0,PREVIEW_NAME_LIMIT).join("").trim();
}

export function setPreviewName(raw:string) {
  const next=normalizePreviewName(raw);
  if(next===current)return;
  current=next;
  for(const listener of listeners)listener();
}

export function currentPreviewName():string { return current; }

function subscribe(listener:()=>void) {
  listeners.add(listener);
  return ()=>{ listeners.delete(listener); };
}

/** The shared name, for a client component; "" on the server, so every page renders without it. */
export function usePreviewName():string {
  return useSyncExternalStore(subscribe,currentPreviewName,()=>"");
}

/**
 * The public address the company page would get, by the same rule as
 * `companySlugFrom` in lib/preseason/authorization.ts (a test holds the two
 * together), or null where that rule finds nothing to use - a name in a script
 * with no Latin letters - rather than an address the board would never give.
 */
export function previewSlug(name:string):string|null {
  const slug=name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80).replace(/-+$/,"");
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)?slug:null;
}

/**
 * Up to two initials for a seat too small for the whole name: the first letter
 * of the first two words, whole graphemes, so accents stay intact; one
 * character for scripts written without spaces, and for joined scripts, whose
 * letters would otherwise run together into a word. Each initial stays one
 * letter when capitalised ("ß" gives "S", not "SS"), and a name without a
 * letter or digit keeps its own first character.
 */
export function previewInitials(name:string,locale="en"):string {
  const segmenter=new Intl.Segmenter(locale,{granularity:"grapheme"});
  const first=(text:string)=>[...segmenter.segment(text)][0]?.segment??"";
  const normalized=normalizePreviewName(name);
  const words=normalized.split(" ").filter(word=>/\p{L}|\p{N}/u.test(word));
  if(!words.length)return first(normalized);
  const initial=(word:string)=>first(first(word.replace(/^[^\p{L}\p{N}]+/u,"")).toLocaleUpperCase(locale));
  if(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}|\p{Script=Arabic}|\p{Script=Hebrew}|\p{Script=Devanagari}|\p{Script=Bengali}/u.test(words[0]))return initial(words[0]);
  return words.slice(0,2).map(initial).join("");
}
