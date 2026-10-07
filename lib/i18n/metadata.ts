import type { Messages } from "./en.ts";

/**
 * How each page names itself in a browser tab and a link preview. Shared pages
 * (sign-in, sign-up, join, games, policies) name neither world; the
 * companies' pages name the companies' board, the individuals' page names
 * theirs - so a link to one never previews as the other.
 */
export const SITE="Origin Trophy";

export type PageMetadata={title:string;description:string};

/** The site default: the brand alone, and a line that speaks to both worlds. */
export function sharedMetadata(t:Messages):PageMetadata {
  return {title:SITE,description:t.siteDescription};
}

/** A companies' page: named "Companies" first, then the page; its own description. */
export function companiesMetadata(t:Messages,description:string=t.hero,name:string=t.board):PageMetadata {
  return {title:`${SITE} — ${t.businessNav} · ${name}`,description};
}

/** The story: shared by both worlds, so it names neither. */
export function storyMetadata(t:Messages):PageMetadata {
  return {title:`${SITE} — ${t.storyNav}`,description:t.storyLede};
}

/** The individuals' page: named "Individuals" first, then their board; their own line. */
export function individualsMetadata(t:Messages):PageMetadata {
  return {title:`${SITE} — ${t.peopleNav} · ${t.peopleBoard}`,description:t.peopleHero};
}
