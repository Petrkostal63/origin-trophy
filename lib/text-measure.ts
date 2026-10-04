/**
 * How the pictures that carry a typed name size it, without a browser to
 * measure with: the same estimate everywhere a name is fitted - the podium's
 * plate, the six promises' pictures, the map's label - so a name in any
 * script is fitted to its frame rather than spilling past it or being
 * squeezed for nothing.
 */

/** Characters that set a whole em: CJK ideographs, kana, Hangul and full-width forms. */
const WIDE=/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/u;

/**
 * Roughly how wide `text` sets at `size`, in the same units: a wide character
 * one em, a capital .76, anything else .58, a space .3, a non-spacing or
 * enclosing mark (an accent, a virama) nothing - spacing vowel signs such as
 * Devanagari's take room like a letter - plus `tracking` (the letter-spacing,
 * in em) on every character that takes space.
 */
export function textWidth(text:string,size:number,tracking=0):number {
  let ems=0;
  for(const char of text){
    if(/[\p{Mn}\p{Me}]/u.test(char))continue;
    if(WIDE.test(char))ems+=1;
    else if(char===" ")ems+=.3;
    else if(/\p{Lu}/u.test(char))ems+=.76;
    else ems+=.58;
    ems+=tracking;
  }
  return ems*size;
}

/** Letters only Vietnamese writes: its tone-marked vowels, and ơ and ư. */
const VIETNAMESE=/[\u01a0\u01a1\u01af\u01b0\u1ea0-\u1ef9]/u;

/**
 * Which face a typed name is set in: the wordmark's Bodoni while every letter
 * is one the Bodoni faces carry (Latin-1), or one serif for the whole name
 * otherwise, so "Česká spořitelna" never mixes two fonts mid-word - for a
 * Vietnamese name, a serif that sets its stacked marks whole (Georgia draws
 * the acute of "ấ" apart from its letter).
 */
export function nameFace(name:string):"mark"|"serif"|"vietnamese" {
  // Composed first, so a name typed with separate accents is judged as shown.
  const text=name.normalize("NFC");
  if(/^[\u0000-\u00ff]*$/.test(text))return "mark";
  return VIETNAMESE.test(text)?"vietnamese":"serif";
}
