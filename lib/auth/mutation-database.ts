import type {Database,Statement} from "../preseason/repository.ts";
import type {SessionIdentity} from "./session.ts";

/** A loggable refusal with no account/session/credential detail. */
export class MutationPermissionError extends Error {
  constructor(){super("Mutation authorization changed");this.name="MutationPermissionError";}
}

/**
 * Request-local database capability. The authenticated session is rechecked in
 * the SAME D1 batch as each write, not just before awaiting a body/other work.
 * The named CHECK aborts the entire batch on lost standing. Its assertion row
 * is deleted before commit; neither success nor rejection retains a permit.
 * Existing domain/ownership/revision guards remain required and unchanged.
 */
export function mutationDatabase(db:Database,identity:SessionIdentity):Database {
  const statements=new WeakMap<Statement,{inner:Statement;read:boolean}>();
  const execute=async<T>(list:Statement[]):Promise<Array<{results:T[]}>>=>{
    const id=crypto.randomUUID();
    // Evaluate the authoritative millisecond clock inside SQLite execution,
    // after any D1/network queue delay; equality means the session is expired.
    // SQLite gives both 'now' calls the same value within this statement.
    const guard=db.prepare(`INSERT INTO mutation_authorization_guards(id,allowed)
      SELECT ?,CASE WHEN EXISTS (
        SELECT 1 FROM auth_sessions s JOIN accounts a ON a.id=s.account_id
        WHERE s.id=? AND s.account_id=? AND s.revoked_at IS NULL AND s.expires_at>(CAST(strftime('%s','now') AS INTEGER)*1000
          + CAST(substr(strftime('%f','now'),4,3) AS INTEGER))
          AND a.disabled_at IS NULL AND a.lifecycle_state='active'
          AND a.platform_role IN ('user','admin')) THEN 1 ELSE 0 END`)
      .bind(id,identity.sessionId,identity.accountId);
    const cleanup=db.prepare("DELETE FROM mutation_authorization_guards WHERE id=?").bind(id);
    try {const rows=await db.batch<T>([guard,...list,cleanup]);return rows.slice(1,-1);}
    catch(error) {
      // Only this deliberately named constraint denotes authorization loss.
      // Outages, domain constraints and unrelated SQL failures still propagate.
      if(error instanceof Error&&error.message.includes("mutation_authorization_allowed"))
        throw new MutationPermissionError();
      throw error;
    }
  };
  const wrap=(inner:Statement,read:boolean):Statement=>{
    const statement:Statement={
      bind(...values:unknown[]){return wrap(inner.bind(...values),read);},
      async all<T>(){return read?inner.all<T>():(await execute<T>([inner]))[0];},
      async first<T>(){return read?inner.first<T>():((await execute<T>([inner]))[0]?.results[0]??null);},
    };
    statements.set(statement,{inner,read});return statement;
  };
  return {
    // SELECT is safe to read without an extra write transaction. Anything else
    // (including a WITH-prefixed mutation) conservatively uses the guard.
    prepare(query:string){return wrap(db.prepare(query),/^\s*SELECT\b/i.test(query));},
    async batch<T>(list:Statement[]){
      const inner=list.map(statement=>{
        const prepared=statements.get(statement);
        if(!prepared)throw new Error("Statement is not from this mutation context");
        return prepared.inner;
      });
      return execute<T>(inner);
    },
  };
}
