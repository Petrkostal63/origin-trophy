import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Checks, from outside, that the site is behind the founder's own Cloudflare
 * Access: a request with no Access session must be turned away by that Access
 * team, never answered by the application. Run it after every deployment for as
 * long as the site is founder-only (docs/DEPLOYMENT.md):
 *
 *   npm run cf:verify-gate -- https://origin-trophy.petrko63.workers.dev --team <team>
 *
 * `<team>` is the Zero Trust team name the founder chose, the first label of
 * `<team>.cloudflareaccess.com`. It is required: a redirect to some other
 * team's login does not show that the founder's policy is in front.
 *
 * It fails closed. Only a redirect into that team's login, or to Access's own
 * `/cdn-cgi/access/` path on the same host, counts as gated; any other answer -
 * a page, an error, a redirect somewhere else, a network failure - counts as
 * reachable.
 */

/**
 * A page, the API route every form starts with, a page behind sign-in and a
 * static asset. Static assets are served by Cloudflare's asset router rather
 * than by the application, so they are checked on their own.
 */
export const GATE_PATHS=["/","/api/auth/csrf","/sign-in","/brand/ot-mark.svg"] as const;

export type GateVerdict={path:string;ok:boolean;detail:string};

const REDIRECT=new Set([301,302,303,307,308]);
const DNS_LABEL=/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const ACCESS_SUFFIX=".cloudflareaccess.com";

/**
 * The login host of the founder's Zero Trust team, from its name or its full
 * host name. Anything that is not exactly one team is refused.
 */
export function accessTeamHost(team:string|undefined):string {
  const name=(team??"").endsWith(ACCESS_SUFFIX)?(team??"").slice(0,-ACCESS_SUFFIX.length):(team??"");
  if(!DNS_LABEL.test(name))
    throw new Error("Give the Zero Trust team name with --team, e.g. --team origintrophy for origintrophy.cloudflareaccess.com");
  return name+ACCESS_SUFFIX;
}

export function accessGateVerdict(requested:URL,status:number,location:string|null,teamHost:string):GateVerdict {
  const path=requested.pathname;
  if(!REDIRECT.has(status))return {path,ok:false,detail:`answered ${status} without Access in front`};
  if(!location)return {path,ok:false,detail:`${status} without a Location`};
  let target:URL;
  try { target=new URL(location,requested); }
  catch { return {path,ok:false,detail:`${status} to an unreadable Location`}; }
  // Access sends a visitor to the team's own login on <team>.cloudflareaccess.com,
  // or to /cdn-cgi/access/ on the same host, which Cloudflare's edge answers
  // before any Worker runs and which only the host's own Access can serve. The
  // application never redirects to either.
  const toTeamLogin=target.protocol==="https:"&&target.hostname===teamHost;
  const toEdgeLogin=target.origin===requested.origin&&target.pathname.startsWith("/cdn-cgi/access/");
  if(toTeamLogin||toEdgeLogin)return {path,ok:true,detail:`${status} to Access (${target.hostname}${target.pathname})`};
  if(target.hostname.endsWith(ACCESS_SUFFIX))
    return {path,ok:false,detail:`${status} to another Access team (${target.hostname}), not ${teamHost}`};
  return {path,ok:false,detail:`${status} to ${target.hostname}${target.pathname}, not to Access`};
}

export async function verifyAccessGate(origin:string,team:string|undefined,
  fetchImpl:typeof fetch=fetch):Promise<GateVerdict[]> {
  const teamHost=accessTeamHost(team);
  let base:URL;
  try { base=new URL(origin); } catch { throw new Error("Give the site's https origin, e.g. https://origin-trophy.petrko63.workers.dev"); }
  if(base.protocol!=="https:"||base.origin!==origin.replace(/\/$/,""))
    throw new Error("Give the site's https origin with no path, e.g. https://origin-trophy.petrko63.workers.dev");
  const results:GateVerdict[]=[];
  for(const path of GATE_PATHS) {
    const requested=new URL(path,base);
    try {
      // No cookies, no credentials, and redirects are not followed: the first
      // answer is what an anonymous visitor gets.
      const response=await fetchImpl(requested,{redirect:"manual",credentials:"omit",
        headers:{"user-agent":"origin-trophy-access-gate-check"}});
      results.push(accessGateVerdict(requested,response.status,response.headers.get("location"),teamHost));
    } catch(error) {
      results.push({path,ok:false,detail:`request failed (${error instanceof Error?error.message:String(error)})`});
    }
  }
  return results;
}

async function main():Promise<void> {
  const args=process.argv.slice(2);
  const teamIndex=args.indexOf("--team");
  const team=teamIndex>=0?args[teamIndex+1]:undefined;
  const origin=args.find((arg,index)=>!arg.startsWith("--")&&(teamIndex<0||index!==teamIndex+1));
  if(!origin||!team) {
    console.error("Usage: npm run cf:verify-gate -- https://<host> --team <Zero Trust team name>");
    process.exitCode=2;
    return;
  }
  const results=await verifyAccessGate(origin,team);
  for(const result of results)console.log(`${result.ok?"ok  ":"FAIL"}  ${result.path}  ${result.detail}`);
  if(results.every(result=>result.ok)) {
    console.log(`${origin}: every checked path stops at the ${accessTeamHost(team)} Access login.`);
    return;
  }
  console.error(`${origin} is NOT verified behind Cloudflare Access. Take the address down first (docs/DEPLOYMENT.md, "If the gate check fails"), then investigate.`);
  process.exitCode=1;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error=>{
    console.error(error instanceof Error?error.message:String(error));
    process.exitCode=1;
  });
}
