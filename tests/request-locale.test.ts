import test from "node:test";
import assert from "node:assert/strict";
import { requestLocale } from "../lib/i18n/request-locale.ts";

const request=(headers:Record<string,string>={})=>
  new Request("https://origin-trophy.example.test/api/test",{headers});

test("request locale uses the same preference order as server-rendered localization",()=>{
  assert.equal(requestLocale(request({
    cookie:"ot-language=cs",
    "accept-language":"de-DE,de;q=0.9,en;q=0.8",
  })),"cs","saved language wins");

  assert.equal(requestLocale(request({
    "accept-language":"de-DE,de;q=0.9,en;q=0.8",
  })),"de","Accept-Language is used without a valid saved preference");

  assert.equal(requestLocale(request({
    cookie:"ot-language=not-a-locale",
    "accept-language":"fr-FR,fr;q=0.9",
  })),"fr","invalid saved preferences do not override the header");

  assert.equal(requestLocale(request()),"en","English is the final fallback");
});

test("legal evidence locale cannot be selected by a JSON body",()=>{
  const req=new Request("https://origin-trophy.example.test/api/test",{
    method:"POST",
    headers:{
      "content-type":"application/json",
      cookie:"ot-language=ar",
      "accept-language":"cs;q=1",
    },
    body:JSON.stringify({locale:"de",termsLocale:"de",permissionLocale:"de"}),
  });
  assert.equal(requestLocale(req),"ar");
});
