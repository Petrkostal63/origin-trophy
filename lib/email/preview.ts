import { MARK_REFERENCE } from "./layout.ts";
import { MAIL_MARK } from "./mark.ts";

/** Browser/export only. Actual provider HTML retains its MIME Content-ID. */
export function previewMailHtml(html:string):string {
  const mapped=html.replaceAll(MARK_REFERENCE,`src="data:${MAIL_MARK.contentType};base64,${MAIL_MARK.base64}"`);
  if(/\bsrc\s*=\s*["']cid:/i.test(mapped))throw new Error("Unsupported preview image");
  return mapped;
}
