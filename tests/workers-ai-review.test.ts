import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answerText, workersAiJudge, WORKERS_AI_MODEL, type WorkersAi } from "../lib/business/workers-ai-review.ts";
import { AI_SCHEMA, AI_SYSTEM, type AiEvidence } from "../lib/business/ai-review.ts";

const evidence:AiEvidence={legalName:"Schmiede Berg GmbH",displayName:"Schmiede Berg",country:"DE",registrationNumber:"HRB 12345",
  domain:"werkstatt-berg.de",website:"https://werkstatt-berg.de",checks:[],pages:[{url:"https://werkstatt-berg.de/",text:"Schmiede Berg"}]};
const verdict=(over:Record<string,unknown>={})=>JSON.stringify({decision:"approve",confidence:0.93,famous_brand:false,reasons:["Own site."],...over});

function fake(answers:unknown[]|Error):{ai:WorkersAi;calls:Record<string,unknown>[]} {
  const calls:Record<string,unknown>[]=[];
  return {calls,ai:{run:async(_model,input)=>{calls.push(input);
    if(answers instanceof Error)throw answers;return answers[calls.length-1];}}};
}

test("the answer is read from either shape Workers AI returns, and nothing else",()=>{
  assert.equal(answerText({choices:[{message:{content:"{\"a\":1}"}}]}),"{\"a\":1}");
  assert.equal(answerText({response:"{\"a\":1}"}),"{\"a\":1}");
  assert.equal(answerText({response:{a:1}}),"{\"a\":1}");
  // A model that spent its whole budget on reasoning answers with empty text.
  assert.equal(answerText({choices:[{message:{content:""}}]}),null);
  for(const nothing of [null,undefined,"text",{},{choices:[]},{choices:[{}]}])assert.equal(answerText(nothing),null);
});

test("the judge sends the shared prompt and schema to the chosen model",async()=>{
  const good=fake([{choices:[{message:{content:verdict()}}]}]);
  const judge=workersAiJudge(good.ai);
  assert.ok(judge);
  assert.deepEqual(await judge(evidence),{decision:"approve",confidence:0.93,famousBrand:false,reasons:["Own site."]});
  const sent=good.calls[0] as {messages:{role:string;content:string}[];response_format:{type:string;json_schema:unknown};max_completion_tokens:number};
  assert.equal(sent.messages[0].content,AI_SYSTEM,"the same rules as the Anthropic judge");
  assert.match(sent.messages[1].content,/<application>/);
  assert.equal(sent.response_format.type,"json_schema");
  assert.deepEqual(sent.response_format.json_schema,AI_SCHEMA);
  // Reasoning counts towards the budget on this model; too small a budget
  // returns empty text, which is no answer.
  assert.ok(sent.max_completion_tokens>=4000);
  assert.equal(WORKERS_AI_MODEL,"@cf/zai-org/glm-5.3");
});

test("no binding, no judge; an outage, a cut-off answer or a confidence out of range is no answer",async()=>{
  assert.equal(workersAiJudge(undefined),null);
  assert.equal(await workersAiJudge(fake(new Error("overloaded")).ai)!(evidence),null);
  for(const answer of [{choices:[{message:{content:""}}]},{choices:[{message:{content:"{\"decision\":\"appro"}}]},
    // Observed on the real model: 95 instead of 0.95. Out of range is refused
    // rather than guessed at, so an application waits for a person.
    {choices:[{message:{content:verdict({confidence:95})}}]},
    {choices:[{message:{content:verdict({decision:"yes"})}}]}])
    assert.equal(await workersAiJudge(fake([answer]).ai)!(evidence),null,JSON.stringify(answer));
  // The schema itself states the range, so a model that honours it cannot answer 95.
  assert.deepEqual((AI_SCHEMA.properties.confidence as {minimum:number;maximum:number}).minimum,0);
  assert.deepEqual((AI_SCHEMA.properties.confidence as {minimum:number;maximum:number}).maximum,1);
});

test("the Worker prefers a key when there is one and otherwise judges with Workers AI",()=>{
  const worker=readFileSync("workers/mail/index.ts","utf8");
  assert.match(worker,/claudeJudge\(env\.ANTHROPIC_API_KEY\)\?\?workersAiJudge\(env\.AI\)/);
  const config=readFileSync("scripts/cloudflare-production-config.ts","utf8");
  assert.match(config,/ai:\{binding:"AI"\}/,"the mail Worker gets the AI binding");
});
