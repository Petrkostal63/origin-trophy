import { readWorld, worldCookie, worldDestination } from "@/lib/world";

/**
 * Remembers a visitor's choice of world - a company or an individual - and
 * sends them on to that world's page. Reached by a plain link (WorldDoor), so
 * the choice holds without JavaScript, from a new tab, or before the page has
 * loaded. The cookie is a display preference only: nothing is authorised by it.
 */
export async function GET(request:Request,{params}:{params:Promise<{world:string}>}) {
  const world=readWorld((await params).world);
  if(world!=="business"&&world!=="person")return new Response("Not found",{status:404,headers:{"Cache-Control":"no-store"}});
  const url=new URL(request.url);
  return new Response(null,{status:303,headers:{
    Location:worldDestination(world,url.searchParams.get("next")),
    "Set-Cookie":worldCookie(world,url.protocol==="https:"),
    "Cache-Control":"no-store",
    "X-Robots-Tag":"noindex",
  }});
}
