import type { Database } from "../preseason/repository.ts";

export type PublicBusinessProfile={
  id:string;
  slug:string;
  name:string;
  country:string;
  sector:string;
  summary:string;
  website:string|null;
};

/**
 * Public Business identity is independent from paid ranking.
 *
 * A company is visible here only after reviewer approval has moved the shared
 * participant into the published/verified/active/clear state. Ranking
 * eligibility and paid support are deliberately NOT part of this query.
 */
export class PublicBusinessProfileService {
  readonly #db:Database;
  constructor(db:Database){this.#db=db;}

  async read(slug:string):Promise<PublicBusinessProfile|null> {
    return this.#db.prepare(`
      SELECT c.id,c.slug,c.name,c.country,c.sector,c.summary,c.website
      FROM companies c
      JOIN business_participants bp ON bp.company_id=c.id
      JOIN participants p ON p.id=bp.participant_id
      WHERE c.slug=?
        AND c.verification='verified'
        AND p.type='business'
        AND p.lifecycle_state='active'
        AND p.publication_state='published'
        AND p.verification_state='verified'
        AND p.moderation_state='clear'
      LIMIT 1
    `).bind(slug).first<PublicBusinessProfile>();
  }
}
