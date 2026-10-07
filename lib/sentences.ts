/**
 * A short line split into its sentences, each kept with its full stop, so the
 * line can break between its sentences and nowhere else - the motto under the
 * footer's wordmark on a narrow phone. Lines written without spaces (Chinese,
 * Japanese) stay whole.
 */
export function sentences(text:string):string[] {
  return text.split(/(?<=[.。，।])\s+/u).filter(Boolean);
}
