import { DEFAULT_PLATFORM_ROLE, type PlatformRole } from "./roles.ts";

/**
 * The statements that create or re-credential one operational account.
 *
 * This lives here, away from the bootstrap script's terminal handling, because
 * it is the part that can be wrong in a way nobody would notice until the day
 * it is needed: the script is run by hand, rarely, against the remote database,
 * and a statement that SQLite refuses would strand the account. So the SQL is
 * built by a pure function and exercised against the real migrated schema in
 * `tests/platform-roles.test.ts`, including a second run over an account that
 * already exists.
 *
 * It deliberately uses no `ON CONFLICT` upsert. `accounts` carries three unique
 * indexes - (provider,subject), email, and the partial index on username - and
 * SQLite refuses an upsert whose conflict target is not the constraint the row
 * actually violates; the partial index additionally has to be named with its own
 * WHERE clause or it matches nothing at all. A guarded INSERT followed by an
 * UPDATE has no such trap, and both statements still pass through the role and
 * username triggers, so the database's refusal to invent an 'admin' row survives
 * this path too.
 */

export type OperationalCredential={algorithm:string;iterations:number;salt:string;hash:string};

export type OperationalAccountPlan={
  id:string;
  username:string;
  role:PlatformRole;
  /**
   * These accounts receive no mail and must not. The address exists because the
   * column is NOT NULL and unique, not because anything sends to it, so it is
   * held in a reserved domain that can never resolve.
   */
  email:string;
  credential:OperationalCredential;
  /** The sealed second-factor envelope, or null to leave the account without one. */
  sealedTotp:string|null;
  now:number;
};

export const operationalAccountEmail=(username:string)=>`${username}@accounts.invalid`;

/** Single-quoted SQL literal. Every value below is ours, and this keeps it that way. */
const quote=(value:string)=>`'${value.replace(/'/g,"''")}'`;

export function operationalAccountSql(plan:OperationalAccountPlan):string {
  if(plan.role===DEFAULT_PLATFORM_ROLE)
    throw new Error("Refusing to bootstrap an ordinary account: those are created by signing up");
  if(plan.role==="admin"&&plan.sealedTotp===null)
    throw new Error("An administrator requires a sealed second factor");
  const username=quote(plan.username);
  const email=quote(plan.email);
  const totp=plan.sealedTotp===null
    ?"totp_secret=NULL,totp_enrolled_at=NULL,totp_last_used_step=NULL"
    :`totp_secret=${quote(plan.sealedTotp)},totp_enrolled_at=${plan.now},totp_last_used_step=NULL`;
  return [
    // Created only when it is genuinely absent. Either unique index finding a row
    // means the account is already there and must be updated, not inserted.
    `INSERT INTO accounts(id,provider,subject,email,created_at,platform_role,username,email_verified_at)`,
    `SELECT ${quote(plan.id)},'password',${email},${email},${plan.now},`,
    `  ${quote(plan.role)},${username},${plan.now}`,
    `WHERE NOT EXISTS(SELECT 1 FROM accounts WHERE username=${username} OR email=${email});`,
    // Makes the role, the login name and the second factor exactly what was
    // asked for, whether the row was just created or already existed.
    `UPDATE accounts SET platform_role=${quote(plan.role)},username=${username},${totp}`,
    `WHERE email=${email};`,
    // account_id is the primary key here, so this conflict target is the
    // constraint a second run actually violates.
    `INSERT INTO account_credentials(account_id,algorithm,iterations,salt,hash,updated_at)`,
    `SELECT id,${quote(plan.credential.algorithm)},${plan.credential.iterations},`,
    `  ${quote(plan.credential.salt)},${quote(plan.credential.hash)},${plan.now}`,
    `FROM accounts WHERE email=${email}`,
    `ON CONFLICT(account_id) DO UPDATE SET algorithm=excluded.algorithm,`,
    `  iterations=excluded.iterations,salt=excluded.salt,hash=excluded.hash,`,
    `  updated_at=excluded.updated_at;`,
    // Any session that existed under the old credential dies with it, under the
    // same reason the password-change path records.
    `UPDATE auth_sessions SET revoked_at=${plan.now},revoked_reason='password_changed'`,
    `WHERE revoked_at IS NULL AND account_id IN (SELECT id FROM accounts WHERE email=${email});`,
  ].join("\n");
}
