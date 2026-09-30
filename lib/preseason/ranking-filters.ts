import type { BoardRow } from "./rules.ts";

export type RankingFilterValue=string|string[]|undefined;

export type RankingFilters={
  country:string|null;
  sector:string|null;
  active:boolean;
  rows:BoardRow[];
  noMatches:boolean;
};

function one(value:RankingFilterValue):string|null {
  const candidate=Array.isArray(value)?value[0]:value;
  if(typeof candidate!=="string")return null;
  const trimmed=candidate.trim();
  if(!trimmed||trimmed.length>80)return null;
  return trimmed;
}

/**
 * Ranking filters affect only visibility, never world-rank calculation.
 *
 * The board rows already carry their canonical global rank. This function only
 * selects rows from that board; it never renumbers them.
 */
export function applyRankingFilters(
  rows:BoardRow[],
  input:{country?:RankingFilterValue;sector?:RankingFilterValue},
):RankingFilters {
  const rawCountry=one(input.country);
  const country=rawCountry&&/^[A-Za-z]{2}$/.test(rawCountry)
    ?rawCountry.toUpperCase():null;
  const sector=one(input.sector);
  const active=country!==null||sector!==null;
  const filtered=rows.filter(row=>
    (country===null||row.country===country)
    &&(sector===null||row.sector===sector)
  );
  return {
    country,sector,active,rows:filtered,
    noMatches:active&&rows.length>0&&filtered.length===0,
  };
}
