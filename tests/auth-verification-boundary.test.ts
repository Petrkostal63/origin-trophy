import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync,type SQLInputValue} from 'node:sqlite';
import {readFileSync,readdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {handleVerifyEmail} from '../lib/auth/endpoints.ts';
import {CsrfProtection,CSRF_COOKIE_NAME,CSRF_HEADER_NAME,ANONYMOUS_BINDING} from '../lib/auth/csrf.ts';
import {PersistentRateLimiter,UNTRUSTED_CLIENT_IDENTITY} from '../lib/auth/rate-limit.ts';
import type {AuthContext} from '../lib/auth/http.ts';
import type {Database,Statement} from '../lib/preseason/repository.ts';

const origin='https://app.example.test';
const csrf=await CsrfProtection.fromRawSecret(new Uint8Array(32).fill(3));
function setup(){
 const sql=new DatabaseSync(':memory:');
 for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(`drizzle/${file}`,'utf8'));
 function prepare(query:string,values:SQLInputValue[]=[]):Statement {
  return {bind(...args:unknown[]){return prepare(query,args as SQLInputValue[]);},
   async first<T>(){return (sql.prepare(query).get(...values)??null) as T|null;},async all<T>(){return {results:sql.prepare(query).all(...values) as T[]};}};
 }
 const db:Database={prepare,async batch<T>(statements:Statement[]){sql.exec('BEGIN');try{const result=[];for(const statement of statements)result.push(await statement.all<T>());sql.exec('COMMIT');return result;}catch(error){sql.exec('ROLLBACK');throw error;}}};
 const context:AuthContext={db,csrf,appOrigin:origin,secureCookies:true,checkoutMode:"test" as const,now:()=>10000,limiter:new PersistentRateLimiter(db)};
 return {sql,context};
}
async function request(options:{headers?:Record<string,string>;token?:string;invalidCsrf?:boolean;method?:string}={}){
 const secret=await csrf.issue(ANONYMOUS_BINDING);
 return new Request(origin+'/api/auth/verify-email',{method:options.method??'POST',headers:{origin,'content-type':'application/json',cookie:`${CSRF_COOKIE_NAME}=${secret}`,[CSRF_HEADER_NAME]:options.invalidCsrf?'wrong':secret,...options.headers},body:JSON.stringify({token:options.token??'unknown.validsecret'})});
}

test('generic verification consumption exhausts a persistent per-client counter before processing tokens',async()=>{
 const {sql,context}=setup();
 try {
  for(let i=0;i<10;i++)assert.equal((await handleVerifyEmail(await request(),context)).status,400);
  const limited=await handleVerifyEmail(await request(),context);
  assert.equal(limited.status,429);assert.deepEqual(await limited.json(),{error:'rate_limited'});
  assert.ok(Number(limited.headers.get('retry-after'))>0);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM auth_tokens').get()?.n,0);
 }finally{sql.close();}
});

test('verification limiter outage fails closed before any token lookup and reveals no token detail',async()=>{
 const {sql,context}=setup();let calls=0;let databaseCalls=0;
 context.limiter={async consume(){calls++;throw new Error('test counter unavailable');},async purgeExpired(){return 0;}};
 context.db={prepare(){databaseCalls++;throw new Error('unexpected token lookup');},async batch(){databaseCalls++;throw new Error('unexpected token mutation');}};
 try {
  const response=await handleVerifyEmail(await request(),context);
  assert.equal(response.status,503);assert.deepEqual(await response.json(),{error:'rate_limit_unavailable'});
  assert.equal(calls,1);assert.equal(databaseCalls,0);
 }finally{sql.close();}
});

test('browser identity and forwarded-IP headers do not vary the verification counter key or authenticate a caller',async()=>{
 const {sql,context}=setup();const seen:{scope:string;identity:string}[]=[];
 context.limiter={async consume(scope,identity){seen.push({scope,identity});return {allowed:false,remaining:0,retryAfterSeconds:60};},async purgeExpired(){return 0;}};
 try {
  for(const headers of ([{},{'x-forwarded-for':'192.0.2.1','x-real-ip':'192.0.2.2'},{'oai-authenticated-user-id':'someone','x-user-id':'someone'}] as Record<string,string>[])){
   assert.equal((await handleVerifyEmail(await request({headers}),context)).status,429);
  }
  assert.deepEqual(seen,Array(3).fill({scope:'verificationConsume',identity:UNTRUSTED_CLIENT_IDENTITY}));
 }finally{sql.close();}
});

test('verification still refuses hostile origins and invalid CSRF before consuming a rate budget',async()=>{
 const {sql,context}=setup();let calls=0;
 context.limiter={async consume(){calls++;return {allowed:true,remaining:9,retryAfterSeconds:0};},async purgeExpired(){return 0;}};
 try {
  assert.equal((await handleVerifyEmail(await request({headers:{origin:'https://evil.example.test'}}),context)).status,403);
  assert.equal((await handleVerifyEmail(await request({invalidCsrf:true}),context)).status,403);
  assert.equal(calls,0);
 }finally{sql.close();}
});

test('the actual verification page exports no-referrer metadata for its bearer query',async()=>{
 const result=await build({entryPoints:[resolve('app/verify-email/page.tsx')],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',external:['react','react-dom','next'],tsconfig:resolve('tsconfig.json'),
  // The page resolves the visitor's language from the request, which is not what this test is about: stub only that edge.
  plugins:[{name:'request-edge',setup(b){
   b.onResolve({filter:/^next\/headers$/},a=>({path:a.path,namespace:'stub'}));
   b.onLoad({filter:/.*/,namespace:'stub'},()=>({contents:'export async function cookies(){return {get:()=>undefined};} export async function headers(){return {get:()=>""};}',loader:'js'}));
  }}]});
 const temporary=resolve(`.verification-page-test-${process.pid}-${Date.now()}.mjs`);
 writeFileSync(temporary,result.outputFiles[0].text);
 try {const pageModule=await import(pathToFileURL(temporary).href);assert.equal(pageModule.metadata.referrer,'no-referrer');}
 finally{unlinkSync(temporary);}
});
