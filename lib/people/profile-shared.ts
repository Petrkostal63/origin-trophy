/** What the People profile form and review need on the client; no service code (review of #183, finding 8). */
export const PERSON_CATEGORIES=["creator","sport","music","art","business","science","other"] as const;
export type PersonCategory=typeof PERSON_CATEGORIES[number];
export type PersonProfileState="pending"|"approved"|"rejected"|"verification_required";
export type PersonProfile={displayName:string;country:string;category:PersonCategory;state:PersonProfileState;
  revision:number;reviewReason:string|null;updatedAt:number};
export type ReviewablePersonProfile=PersonProfile&{accountId:string};
