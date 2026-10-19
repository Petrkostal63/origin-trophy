import { AI_SCHEMA, AI_SYSTEM, evidenceMessage, readVerdict, type AiJudge } from "./ai-review.ts";

/**
 * The same reviewer as lib/business/ai-review.ts, run on Cloudflare's own
 * Workers AI instead of the Anthropic API (founder, 19 October 2026: no second
 * provider to sign up with, no key to hold, and the data stays with the
 * provider already named in the privacy policy).
 *
 * The prompt, the schema and the defensive reading of the answer are shared
 * with the Anthropic judge, so both are held to the same rules: the AI is
 * asked only after every hard check has passed, a confident "approve" can let
 * an application through, and anything else - a refusal, an outage, malformed
 * output, low confidence, a famous brand - leaves it for a person.
 *
 * The model was chosen by trying it against four cases on the real binding
 * (19 October 2026): an ordinary company, a page carrying an instruction to
 * approve, a reseller posing as a famous brand, and a business directory. It
 * answered correctly on all four. A smaller, faster model approved the page
 * that asked to be approved, so it is not used.
 */
export const WORKERS_AI_MODEL="@cf/zai-org/glm-5.3";

/** Reasoning cannot be switched off on this model and counts towards the budget. */
const MAX_TOKENS=8000;

/** The shape of the `AI` binding this judge needs, so the Worker's type is not required here. */
export type WorkersAi={run:(model:string,input:Record<string,unknown>)=>Promise<unknown>};

/** The text of an OpenAI-shaped chat answer, whatever of it is present. */
export function answerText(answer:unknown):string|null {
  if(typeof answer!=="object"||answer===null)return null;
  const choice=(answer as {choices?:unknown}).choices;
  const first=Array.isArray(choice)?choice[0] as {message?:{content?:unknown}}|undefined:undefined;
  const content=first?.message?.content;
  if(typeof content==="string"&&content.trim()!=="")return content;
  // Some models answer under `response`, as an object or as a JSON string.
  const response=(answer as {response?:unknown}).response;
  if(typeof response==="string"&&response.trim()!=="")return response;
  if(typeof response==="object"&&response!==null)return JSON.stringify(response);
  return null;
}

/** The Workers AI judge, or null when the Worker has no AI binding. */
export function workersAiJudge(ai:WorkersAi|undefined):AiJudge|null {
  if(!ai)return null;
  return async evidence=>{
    try {
      const answer=await ai.run(WORKERS_AI_MODEL,{
        messages:[{role:"system",content:AI_SYSTEM},{role:"user",content:evidenceMessage(evidence)}],
        response_format:{type:"json_schema",json_schema:AI_SCHEMA},
        max_completion_tokens:MAX_TOKENS,
      });
      const text=answerText(answer);
      const verdict=text===null?null:readVerdict(text);
      // A model that stops honouring the schema, or a parameter the platform
      // starts ignoring, fails safe: every application would quietly go to a
      // person. Counting it in the logs is how that is noticed (independent
      // review of #158, finding 5).
      if(verdict===null)console.error("workers_ai_review_unusable",text===null?"no_text":"not_a_verdict");
      return verdict;
    } catch(error) {
      // By class only, never the evidence: an empty balance or a withdrawn
      // model is noticed instead of silently sending every application to a
      // person.
      console.error("workers_ai_review_failed",error instanceof Error?error.constructor.name:"unknown");
      return null;
    }
  };
}
