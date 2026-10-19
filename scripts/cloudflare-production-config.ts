import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readMailConfig } from "../lib/email/config.ts";

/**
 * Turns the Workers config the build generates into the one a deployment uses.
 *
 * `npm run build` writes `dist/server/wrangler.json`, a complete Wrangler config
 * whose only D1 binding is a placeholder (`site-creator-d1`, an all-zero id) so
 * that local preview and ChatGPT Sites keep working unchanged. The founder's own
 * Cloudflare account needs the same config with the real database, the real
 * variables, and a migrations directory Wrangler can apply.
 *
 * The generated file stays the source of truth for everything the build decides
 * - entry point, compatibility date and flags, module rules, static assets - and
 * this only overlays the few deployment facts on top of it. Copying the generated
 * config by hand instead would drift the moment the build tool changed it.
 *
 * There is one Worker and one database, deployed in one of two phases, each with
 * its own committed descriptor (see docs/DEPLOYMENT.md):
 *
 * - `preview` (deploy/cloudflare.preview.json): the founder-only phase. The
 *   Worker answers only on its own workers.dev address, which Cloudflare Access
 *   must already cover, and APP_BASE_URL is exactly that address, because the
 *   Origin check accepts form posts from that one origin only.
 * - `production` (deploy/cloudflare.production.json): the real domain. No
 *   workers.dev address; APP_BASE_URL is https://origintrophy.com.
 *
 * It fails closed. It refuses to produce a deployable config while the database
 * id is still a placeholder, while a variable looks like a secret, while
 * APP_BASE_URL is not the exact origin the phase is served on, or while the
 * generated config does not have exactly the binding the application reads.
 * Secrets never pass through here: they are set with `wrangler secret put`.
 *
 * A descriptor may also describe the phase's mail Worker (P0.4 slice 3,
 * `workers/mail`), which gets its own config (`mailWorkerWranglerConfig`) with
 * the same database. Its MAIL_ENABLED variable is the one mail switch: only when
 * it is "true" does the application get its queue bindings. Until then the mail
 * routes answer 503 instead of accepting requests nothing would send.
 */

export type DeployTarget="preview"|"production";

export type ProductionDescriptor={
  /** Which phase this descriptor deploys. It has to match the command's target. */
  target:DeployTarget;
  workerName:string;
  /**
   * The account's workers.dev subdomain, as Workers & Pages → Account details
   * shows it. Preview only: it pins the one address the preview may use,
   * `https://<workerName>.<workersDevSubdomain>.workers.dev`. Production has no
   * workers.dev address, so a production descriptor must not carry one.
   */
  workersDevSubdomain?:string;
  d1:{binding:string;databaseName:string;databaseId:string};
  vars:Record<string,string>;
  /**
   * Production only: the hostnames attached to the Worker as Cloudflare custom
   * domains - the apex of APP_BASE_URL and, optionally, its www. Wrangler
   * creates their DNS records and certificates on deploy.
   */
  customDomains?:string[];
  /** The phase's mail Worker, when it has one. */
  mail?:MailDescriptor;
};

export type MailDescriptor={
  /** The consumer Worker's own name; never the application's. */
  workerName:string;
  /** The queue the application writes mail intents to and the mail Worker consumes. */
  queue:string;
  /** Where the queue puts an intent it could not deliver after its last retry. */
  deadLetterQueue:string;
  /**
   * The mail Worker's plain variables: MAIL_ENABLED ("true" or "false") and the
   * rest of lib/email/config.ts, plus AUTH_MAIL_ENVELOPE_KEY_ID. APP_ENV and
   * APP_BASE_URL come from the phase's own variables, so the links in mail can
   * only ever point where the application is served.
   */
  vars:Record<string,string>;
};

type GeneratedConfig=Record<string,unknown>&{
  d1_databases?:Array<Record<string,unknown>>;
  vars?:Record<string,unknown>;
  queues?:Record<string,unknown>;
};

/** The queue bindings the application reads (lib/auth/runtime.ts). All three name the one mail queue. */
export const APP_MAIL_QUEUE_BINDINGS=Object.freeze(["AUTH_RESET_QUEUE","AUTH_VERIFICATION_QUEUE","BUSINESS_WORK_EMAIL_QUEUE"]);

/** The mail Worker's entry, relative to where its config is written (dist/mail/). */
export const MAIL_WORKER_MAIN="../../workers/mail/index.ts";

/** Where each phase's mail Worker config is written. */
export function mailConfigPath(target:DeployTarget):string {
  return `dist/mail/wrangler.${target}.json`;
}

const QUEUE_NAME=/^[a-z0-9][a-z0-9-]{0,62}$/;

/** The id the build writes for local preview and ChatGPT Sites. Never deployable. */
export const PLACEHOLDER_DATABASE_ID="00000000-0000-4000-8000-000000000000";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SECRET_LIKE=/SECRET|TOKEN|PASSWORD|PRIVATE|API_KEY|_KEY$/i;
const DNS_LABEL=/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * Applied migrations live in the repository's `drizzle/` directory, and Wrangler
 * resolves `migrations_dir` relative to the config file, which is written next to
 * the generated one in `dist/server/`.
 */
export const MIGRATIONS_DIR="../../drizzle";

/** Where each phase's descriptor is committed and where its config is written. */
export function configPaths(target:DeployTarget):{descriptor:string;output:string} {
  return {descriptor:`deploy/cloudflare.${target}.json`,output:`dist/server/wrangler.${target}.json`};
}

/**
 * The only origin the Worker answers on in the preview phase, from the two
 * facts the descriptor pins: the Worker's name and the account's subdomain.
 */
export function previewOrigin(descriptor:Pick<ProductionDescriptor,"workerName"|"workersDevSubdomain">):string {
  const subdomain=descriptor.workersDevSubdomain;
  if(typeof subdomain!=="string"||!DNS_LABEL.test(subdomain))
    throw new Error("workersDevSubdomain must be the account's workers.dev subdomain (Workers & Pages → Account details)");
  return `https://${descriptor.workerName}.${subdomain}.workers.dev`;
}

/**
 * Checks a descriptor's mail section and says whether mail is switched on. No
 * section means no mail Worker for the phase, and no queue bindings for the
 * application.
 */
export function validatedMail(descriptor:ProductionDescriptor):{mail:MailDescriptor;enabled:boolean}|null {
  const mail=descriptor.mail;
  if(mail===undefined)return null;
  if(typeof mail.workerName!=="string"||!DNS_LABEL.test(mail.workerName)||mail.workerName===descriptor.workerName)
    throw new Error("mail.workerName must be a valid Worker name other than the application's");
  for(const [label,name] of [["mail.queue",mail.queue],["mail.deadLetterQueue",mail.deadLetterQueue]] as const)
    if(typeof name!=="string"||!QUEUE_NAME.test(name))throw new Error(`${label} must be a valid queue name`);
  if(mail.queue===mail.deadLetterQueue)throw new Error("mail.deadLetterQueue must be a different queue from mail.queue");
  if(!mail.vars||typeof mail.vars!=="object")throw new Error("mail.vars must be an object");
  for(const [name,value] of Object.entries(mail.vars)) {
    if(SECRET_LIKE.test(name))
      throw new Error(`mail.vars.${name} looks like a secret; set it with wrangler secret put, not as a variable`);
    if(typeof value!=="string")throw new Error(`mail.vars.${name} must be a string`);
    if(name==="APP_ENV"||name==="APP_BASE_URL")
      throw new Error(`mail.vars.${name} comes from the phase's own vars; remove it here`);
  }
  const enabled=mail.vars.MAIL_ENABLED;
  if(enabled!=="true"&&enabled!=="false")throw new Error('mail.vars.MAIL_ENABLED must be "true" or "false"');
  // The mail Worker reads its configuration with lib/email/config.ts. It is read
  // the same way here, with a stand-in for the API key (a secret, set in the
  // Worker's secret store), so a configuration the Worker would refuse is never
  // deployed as if it worked.
  try { readMailConfig({...descriptor.vars,...mail.vars,RESEND_API_KEY:"set-as-a-secret"}); }
  catch { throw new Error("mail.vars is not a mail configuration lib/email/config.ts accepts for this phase"); }
  if(enabled==="true"&&!/^[A-Za-z0-9_.:-]{1,64}$/.test(mail.vars.AUTH_MAIL_ENVELOPE_KEY_ID??""))
    throw new Error("mail.vars.AUTH_MAIL_ENVELOPE_KEY_ID must name the envelope key before mail is switched on");
  return {mail,enabled:enabled==="true"};
}

export function productionWranglerConfig(generated:GeneratedConfig,descriptor:ProductionDescriptor,
  target:DeployTarget):GeneratedConfig {
  if(target!=="preview"&&target!=="production")throw new Error("target must be preview or production");
  // A descriptor deploys only the phase it was written for, so the production
  // command can never pick up the preview's address or the other way round.
  if(descriptor.target!==target)
    throw new Error(`This descriptor is for target ${String(descriptor.target)}, not ${target}`);
  if(!DNS_LABEL.test(descriptor.workerName))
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
  // exactly the origin this phase is served on: https, no path, no trailing
  // slash, and only one of them.
  const baseUrl=descriptor.vars.APP_BASE_URL;
  let origin:URL;
  try { origin=new URL(baseUrl??""); } catch { throw new Error("APP_BASE_URL must be an absolute URL"); }
  if(origin.protocol!=="https:"||origin.origin!==baseUrl)
    throw new Error("APP_BASE_URL must be an https origin with no path");
  const onWorkersDev=origin.hostname==="workers.dev"||origin.hostname.endsWith(".workers.dev");
  if(target==="preview") {
    // Exactly this Worker on exactly this account's subdomain: a typo, another
    // account or another Worker is refused rather than deployed.
    const expected=previewOrigin(descriptor);
    if(baseUrl!==expected)throw new Error(`APP_BASE_URL for the preview must be exactly ${expected}`);
  } else {
    if(descriptor.workersDevSubdomain!==undefined)
      throw new Error("A production descriptor has no workers.dev address; remove workersDevSubdomain");
    if(onWorkersDev)
      throw new Error("APP_BASE_URL for production must be the real domain, not a workers.dev address");
  }
  if(descriptor.vars.APP_ENV!=="production")
    throw new Error("APP_ENV must be production");
  const domains=descriptor.customDomains??[];
  if(target==="preview"&&domains.length)
    throw new Error("The preview answers on workers.dev only; remove customDomains");
  for(const domain of domains)
    if(domain!==origin.hostname&&domain!==`www.${origin.hostname}`)
      throw new Error(`customDomains may only name ${origin.hostname} and www.${origin.hostname}`);
  if(new Set(domains).size!==domains.length)throw new Error("customDomains lists a domain twice");
  const mail=validatedMail(descriptor);

  return {
    ...generated,
    // Every mail route writes to the one mail queue, and only while mail is
    // switched on. Without these bindings the routes answer 503.
    ...(mail?.enabled?{queues:{...(generated.queues??{}),
      producers:APP_MAIL_QUEUE_BINDINGS.map(binding=>({binding,queue:mail.mail.queue}))}}:{}),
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
    // The preview answers on its workers.dev address, behind Access. Production
    // has none. Per-version preview URLs stay off in both: each would be an
    // origin the Origin check refuses, so they could only ever half-work.
    workers_dev:target==="preview",
    ...(domains.length?{routes:domains.map(pattern=>({pattern,custom_domain:true}))}:{}),
    preview_urls:false,
    observability:{enabled:true},
  };
}

/**
 * The phase's mail Worker config: the application's database (without a
 * migrations directory: the application's deployment applies migrations), a
 * consumer for the mail queue with its dead-letter queue, a drain once a
 * minute, and the variables the Worker reads. It has no workers.dev address,
 * because it has nothing to serve.
 */
export function mailWorkerWranglerConfig(generated:GeneratedConfig,descriptor:ProductionDescriptor,
  target:DeployTarget):Record<string,unknown> {
  // The application's side is checked first, so a mail Worker is never set up
  // for a phase whose application config would be refused.
  productionWranglerConfig(generated,descriptor,target);
  const checked=validatedMail(descriptor);
  if(!checked)throw new Error("This descriptor has no mail section");
  if(typeof generated.compatibility_date!=="string")
    throw new Error("Generated config has no compatibility_date to share with the mail Worker");
  const {mail}=checked;
  return {
    name:mail.workerName,
    main:MAIL_WORKER_MAIN,
    // The same runtime as the application, so the shared code behaves the same.
    compatibility_date:generated.compatibility_date,
    compatibility_flags:generated.compatibility_flags??[],
    workers_dev:false,
    preview_urls:false,
    d1_databases:[{binding:descriptor.d1.binding,database_name:descriptor.d1.databaseName,
      database_id:descriptor.d1.databaseId}],
    queues:{consumers:[{queue:mail.queue,max_batch_size:10,max_batch_timeout:5,max_retries:5,
      dead_letter_queue:mail.deadLetterQueue}]},
    triggers:{crons:["* * * * *"]},
    // The automatic review runs here and judges with Workers AI unless a key
    // is set, so the binding belongs to this Worker.
    ai:{binding:"AI"},
    // AUTO_REVIEW travels with the phase: the mail Worker runs the automatic review sweep.
    vars:{APP_ENV:descriptor.vars.APP_ENV,APP_BASE_URL:descriptor.vars.APP_BASE_URL,
      ...(descriptor.vars.AUTO_REVIEW?{AUTO_REVIEW:descriptor.vars.AUTO_REVIEW}:{}),...mail.vars},
    observability:{enabled:true},
  };
}

function main():void {
  const args=process.argv.slice(2);
  const option=(name:string)=>{
    const index=args.indexOf(name);
    return index>=0&&args[index+1]?args[index+1]:undefined;
  };
  const target=(option("--target")??"production") as DeployTarget;
  if(target!=="preview"&&target!=="production")throw new Error("--target must be preview or production");
  const paths=configPaths(target);
  const generatedPath=resolve(option("--generated")??"dist/server/wrangler.json");
  // A different descriptor can be given for a dry run, but it must still be one
  // written for this target, and the output always goes to this target's file.
  const descriptorPath=resolve(option("--descriptor")??paths.descriptor);
  const outputPath=resolve(paths.output);

  // Tolerates the byte-order mark some Windows editors put in front of JSON.
  const readJson=(path:string)=>JSON.parse(readFileSync(path,"utf8").replace(/^﻿/,""));
  let generated:GeneratedConfig;
  try { generated=readJson(generatedPath); }
  catch { throw new Error(`Cannot read ${generatedPath} - run npm run build first`); }
  const descriptor=readJson(descriptorPath) as ProductionDescriptor;

  writeFileSync(outputPath,JSON.stringify(productionWranglerConfig(generated,descriptor,target),null,2)+"\n");
  console.log(`Wrangler config for ${target} written to ${outputPath}`);
  if(descriptor.mail!==undefined) {
    const mailPath=resolve(mailConfigPath(target));
    mkdirSync(dirname(mailPath),{recursive:true});
    writeFileSync(mailPath,JSON.stringify(mailWorkerWranglerConfig(generated,descriptor,target),null,2)+"\n");
    console.log(`Mail Worker config for ${target} written to ${mailPath}`);
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try { main(); }
  catch(error) {
    console.error(error instanceof Error?error.message:String(error));
    process.exitCode=1;
  }
}
