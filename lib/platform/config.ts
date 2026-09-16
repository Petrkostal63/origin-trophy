import { z } from "zod";

export type RuntimeEnvironment={
  APP_ENV?:string;APP_BASE_URL?:string;CAMPAIGN_ID?:string;RANKING_MODE?:string;RANKING_CURRENCY?:string;
  PEOPLE_ENABLED?:string;PAYOUTS_ENABLED?:string;GAMES_COMPETITIVE_ENABLED?:string;
};

const schema=z.object({
  APP_ENV:z.enum(["development","test","production"]).default("development"),
  APP_BASE_URL:z.string().url().default("http://localhost:5173"),
  CAMPAIGN_ID:z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).default("preseason"),
  RANKING_MODE:z.enum(["test","live"]).default("test"),
  RANKING_CURRENCY:z.literal("EUR").default("EUR"),
  PEOPLE_ENABLED:z.literal("false").default("false"),
  PAYOUTS_ENABLED:z.literal("false").default("false"),
  GAMES_COMPETITIVE_ENABLED:z.literal("false").default("false"),
});

export function readRuntimeConfig(environment:RuntimeEnvironment) {
  const result=schema.safeParse(environment);
  if(!result.success)throw new Error("Invalid runtime configuration");
  const config=result.data,url=new URL(config.APP_BASE_URL);
  if(url.username||url.password||url.search||url.hash||url.pathname!=="/"||
    (config.APP_ENV==="production"&&(
      url.protocol!=="https:"||!["origintrophy.com","www.origintrophy.com"].includes(url.hostname)||url.port||config.RANKING_MODE!=="live"
    )))throw new Error("Invalid runtime configuration");
  return {...config,APP_BASE_URL:url.origin,
    PEOPLE_ENABLED:false as const,PAYOUTS_ENABLED:false as const,GAMES_COMPETITIVE_ENABLED:false as const};
}

export const safeTestRuntime=Object.freeze(readRuntimeConfig({APP_ENV:"test",APP_BASE_URL:"http://localhost:5173",RANKING_MODE:"test"}));
