/**
 * Platform roles: what an account may do to the platform itself, as opposed to
 * what it may do inside one company. The company-scoped roles in
 * `lib/preseason/authorization.ts` are a different axis and neither implies the
 * other: a company owner is still a plain `user` here, and an `admin` gets no
 * company membership it was not given.
 *
 * This file is the only place the three roles and their capabilities are
 * written down. Every guard reads from here rather than hand-comparing strings,
 * so a new role cannot be added in one place and forgotten in another.
 */

export const PLATFORM_ROLES=["user","admin","guest"] as const;
export type PlatformRole=(typeof PLATFORM_ROLES)[number];

/** The role an account has when nothing says otherwise. */
export const DEFAULT_PLATFORM_ROLE:PlatformRole="user";

export function isPlatformRole(value:unknown):value is PlatformRole {
  return typeof value==="string"&&(PLATFORM_ROLES as readonly string[]).includes(value);
}

/**
 * Anything read from the database or a session is narrowed through here, so an
 * unrecognised value becomes the least privileged role rather than being
 * trusted or throwing. A row that somehow says `superadmin` is a plain user.
 */
export function readPlatformRole(value:unknown):PlatformRole {
  return isPlatformRole(value)?value:DEFAULT_PLATFORM_ROLE;
}

/**
 * Whether this role may change anything at all.
 *
 * `guest` exists so the founder, a tester or a reviewer can walk the whole
 * product from a real signed-in session without being able to touch data. It is
 * refused at `guardMutation`, which every state-changing endpoint already goes
 * through, rather than endpoint by endpoint: a new mutation is refused for a
 * guest the day it is written, without anyone remembering to add a check.
 */
export function canMutate(role:PlatformRole):boolean {
  return role!=="guest";
}

/** Whether this role may reach the administration surface and its endpoints. */
export function canAdminister(role:PlatformRole):boolean {
  return role==="admin";
}

/**
 * The few mutations a guest may still make, named rather than inferred.
 *
 * Signing out is the only one: a session that cannot be ended is worse than no
 * guest account at all. It changes nothing but that session's own row, and a
 * guest who cannot sign out would leave a live session behind on a shared
 * machine. Everything else - including changing the guest's own password or
 * email - is refused, because the guest credential is shared and must not be
 * movable by whoever is holding it at the time.
 */
export const GUEST_PERMITTED_MUTATIONS=["sign-out"] as const;
export type GuestPermittedMutation=(typeof GUEST_PERMITTED_MUTATIONS)[number];
