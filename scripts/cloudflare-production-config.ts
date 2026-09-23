import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Turns the Workers config the build generates into the one production deploys.
 *
 * `npm run build` writes `dist/server/wrangler.json`, a complete Wrangler config
 * whose only D1 binding is a placeholder (`site-creator-d1`, an all-zero id) so
 * that local preview and ChatGPT Sites keep working unchanged. Production on the
 * founder's own Cloudflare account needs the same config with the real database,
 * the production variables, and a migrations directory Wrangler can apply.
 *
 * The generated file stays the source of truth for everything the build decides
 * - entry point, compatibility date and flags, module rules, static assets - and
 * this only overlays the few production facts on top of it. Copying the generated
 * config by hand instead would drift the moment the build tool changed it.
 *
 * It fails closed. It refuses to produce a deployable config while the database
 * id is still a placeholder, while a variable looks like a secret, or while the
 * generated config does not have exactly the binding the application reads.
 * Secrets never pass through here: they are set with `wrangler secret put`.
 */

export type ProductionDescriptor={
  workerName:string;
  d1:{binding:string;databaseName:string;databaseId:string};
  vars:Record<string,string>;
  /**
   * Whether the Worker answers on its public `*.workers.dev` address and on
   * version preview URLs. Off by default, because nothing in front of those
   * addresses is founder-only until a Cloudflare Access application covers them.
   * Turned on only after that application exists.
   */
  exposeWorkersDev:boolean;
};

type GeneratedConfig=Record<string,unknown>&{
  d1_databases?:Array<Record<string,unknown>>;
  vars?:Record<string,unknown>;
};

/** The id the build writes for local preview and ChatGPT Sites. Never deployable. */
export const PLACEHOLDER_DATABASE_ID="00000000-0000-4000-8000-000000000000";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET_LIKE=/SECRET|TOKEN|PASSWORD|PRIVATE|API_KEY|_KEY$/i;

/**
 * Applied migrations live in the repository's `drizzle/` directory, and Wrangler
 * resolves `migrations_dir` relative to the config file, which is written next to
 * the generated one in `dist/server/`.
 */
export const MIGRATIONS_DIR="../../drizzle";

export function productionWranglerConfig(generated:GeneratedConfig,
  descriptor:ProductionDescriptor):GeneratedConfig {
  if(!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(descriptor.workerName))
    throw new Error("workerName must be a valid Worker name");

  const bindings=generated.d1_databases??[];
  // The application reads exactly one database binding. A generated config with
  // none, or with several, is not the config this overlay was written for.
  if(bindings.length!==1||bindings[0].binding!==descriptor.d1.binding)
    throw new Error(`Generated config must contain exactly one D1 binding named ${descriptor.d1.binding}`);

  const {databaseId,databaseName}=descriptor.d1;
  if(!UUID.test(databaseId)||databaseId===PLACEHOLDER_DATABASE_ID)
    throw new Error("d1.databaseId is not a real database id yet - create the database first (Phase 1)");
  if(!/^[a-z0-9][a-z0-9-]{0,62}$/.test(databaseName))
    throw new Error("d1.databaseName must be a valid D1 database name");

  for(const [name,value] of Object.entries(descriptor.vars)) {
    // A secret must never reach a committed file or a plain variable, where it
    // is visible to anyone who can read the Worker's settings.
    if(SECRET_LIKE.test(name))
      throw new Error(`${name} looks like a secret; set it with wrangler secret put, not as a variable`);
    if(typeof value!=="string")throw new Error(`${name} must be a string`);
  }

  // The Origin check accepts form posts only from APP_BASE_URL, so it has to be
  // exactly the public origin: https, no path, no trailing slash.
  const baseUrl=descriptor.vars.APP_BASE_URL;
  let origin:URL;
  try { origin=new URL(baseUrl??""); } catch { throw new Error("APP_BASE_URL must be an absolute URL"); }
  if(origin.protocol!=="https:"||origin.origin!==baseUrl)
    throw new Error("APP_BASE_URL must be an https origin with no path");
  if(descriptor.vars.APP_ENV!=="production")
    throw new Error("APP_ENV must be production");

  return {
    ...generated,
    name:descriptor.workerName,
    topLevelName:descriptor.workerName,
    d1_databases:[{
      ...bindings[0],
      binding:descriptor.d1.binding,
      database_name:databaseName,
      database_id:databaseId,
      migrations_dir:MIGRATIONS_DIR,
    }],
    vars:{...(generated.vars??{}),...descriptor.vars},
    workers_dev:descriptor.exposeWorkersDev,
    preview_urls:descriptor.exposeWorkersDev,
    observability:{enabled:true},
  };
}

function main():void {
  const args=process.argv.slice(2);
  const option=(name:string,fallback:string)=>{
    const index=args.indexOf(name);
    return index>=0&&args[index+1]?args[index+1]:fallback;
  };
  const generatedPath=resolve(option("--generated","dist/server/wrangler.json"));
  const descriptorPath=resolve(option("--descriptor","deploy/cloudflare.production.json"));
  const outputPath=resolve(option("--output","dist/server/wrangler.production.json"));

  let generated:GeneratedConfig;
  try { generated=JSON.parse(readFileSync(generatedPath,"utf8")); }
  catch { throw new Error(`Cannot read ${generatedPath} - run npm run build first`); }
  const descriptor=JSON.parse(readFileSync(descriptorPath,"utf8")) as ProductionDescriptor;

  writeFileSync(outputPath,JSON.stringify(productionWranglerConfig(generated,descriptor),null,2)+"\n");
  console.log(`Production Wrangler config written to ${outputPath}`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); }
  catch(error) {
    console.error(error instanceof Error?error.message:String(error));
    process.exitCode=1;
  }
}
