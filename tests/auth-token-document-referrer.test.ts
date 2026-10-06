import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {existsSync,mkdtempSync,rmSync} from "node:fs";
import {dirname,join} from "node:path";
import {tmpdir} from "node:os";
import {pathToFileURL,fileURLToPath} from "node:url";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import nextConfig from "../next.config.ts";

const finalizer=await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.resolve("vinext"))),"server/app-rsc-response-finalizer.js")).href);
const configHeaders=await nextConfig.headers!();
const targets=["/verify-email","/reset-password","/join/business/verify"];
async function documentHeaders(pathname:string,protectedPage=true){
  const response=new Response("streamed document",{headers:{"Content-Type":"text/html"}});
  await finalizer.finalizeAppRscResponse(response,new Request("http://127.0.0.1"+pathname),{
    configHeaders:protectedPage?configHeaders:[],basePath:"",requestContext:{},i18nConfig:undefined,
  });
  return response.headers;
}
test("Vinext finalizes all bearer documents with no-referrer before the body is read",async()=>{
  for(const route of targets)
    assert.equal((await documentHeaders(route+"?token=example-test-only")).get("referrer-policy"),"no-referrer");
  assert.equal((await documentHeaders("/rankings")).get("referrer-policy"),null);
});
const browser=[
  process.env.ProgramFiles&&join(process.env.ProgramFiles,"Google/Chrome/Application/chrome.exe"),
  process.env["ProgramFiles(x86)"]&&join(process.env["ProgramFiles(x86)"],"Microsoft/Edge/Application/msedge.exe"),
  "/usr/bin/google-chrome","/usr/bin/chromium","/usr/bin/chromium-browser",
].find((file):file is string=>Boolean(file&&existsSync(file)));
const runBrowser=promisify(execFile);
test("early browser resource requests do not leak bearer queries while metadata is delayed",{skip:!browser},async()=>{
  const referers:string[]=[];
  let lateMetadata=false;
  const server=createServer((request,response)=>{
    const url=new URL(request.url!,"http://127.0.0.1");
    if(url.pathname==="/early.png"){
      referers.push(request.headers.referer??"");
      response.writeHead(200,{"Content-Type":"image/svg+xml"});
      response.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');return;
    }
    void (async()=>{
      const protectedPage=url.searchParams.get("protected")==="yes";
      const headers=await documentHeaders(url.pathname,protectedPage);
      response.writeHead(200,Object.fromEntries(headers));
      // Same-origin resource is parsed BEFORE the late metadata arrives.
      response.write('<!doctype html><html><head><title>Local security regression</title></head><body><img src="/early.png">');
      setTimeout(()=>{
        lateMetadata=true;
        response.end('<meta name="referrer" content="no-referrer"><p>Delayed metadata</p></body></html>');
      },250);
    })().catch(error=>{response.destroy(error);});
  });
  await new Promise<void>(resolve=>server.listen(0,"127.0.0.1",resolve));
  const address=server.address();assert.ok(address&&typeof address==="object");
  const origin="http://127.0.0.1:"+address.port;
  try {
    for(const protectedPage of [false,true]){
      referers.length=0;lateMetadata=false;
      const profile=mkdtempSync(join(tmpdir(),"origin-referrer-test-"));
      try {
        await runBrowser(browser!,["--headless=new","--disable-gpu","--no-first-run","--disable-extensions",
          "--disable-background-networking","--disable-dev-shm-usage","--no-sandbox","--user-data-dir="+profile,"--dump-dom",
          origin+"/verify-email?token=example-test-only&protected="+(protectedPage?"yes":"no")],
          // A full parallel CI suite can contend for Chrome startup; keep a bounded budget without weakening either assertion.
          {windowsHide:true,timeout:60000,maxBuffer:1024*1024});
        assert.ok(lateMetadata,"browser consumed the delayed document");
        assert.ok(referers.length>0,"early resource request actually occurred");
        if(protectedPage)assert.ok(referers.every(value=>value===""),"document policy applies before late metadata");
        else assert.ok(referers.some(value=>value.includes("token=example-test-only")),"negative control reproduces late-meta leakage");
      } finally {
        assert.ok(profile.startsWith(join(tmpdir(),"origin-referrer-test-")));
        rmSync(profile,{recursive:true,force:true});
      }
    }
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  }
});
