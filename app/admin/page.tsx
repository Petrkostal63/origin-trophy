import { notFound } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { canAdminister } from "@/lib/auth/roles";
import { SiteLink } from "@/components/site-link";

export const dynamic="force-dynamic";

/**
 * The administration surface.
 *
 * Anyone who is not an administrator gets `notFound()`, not a redirect and not
 * a "you may not" page: to everyone else this route simply does not exist, so
 * the surface cannot be enumerated by signed-in users or by anyone at all.
 *
 * This guard is a read of the same session mechanism every API route
 * authenticates with, and it grants nothing by itself. Each administrative
 * action still authorises server-side in its own endpoint; a page that renders
 * is never the thing that decides what may be done.
 */
export default async function AdminPage() {
  const viewer=await readViewer();
  if(!viewer||!canAdminister(viewer.platformRole))notFound();
  return <main className="flow-page">
    <div className="page-kicker">Administration</div>
    <h1>Administration</h1>
    <p className="flow-intro">
      Signed in as <strong>{viewer.email}</strong> with the administrator role.
    </p>
    <p className="flow-intro">
      This surface lists only the tools that exist. The others that belong here -
      the Business review queue, delivery and suppression state, the support
      ledger - are their own reviewed slices, and each will authorise on the
      server in its own endpoint rather than trusting this page.
    </p>
    <ul className="flow-links">
      <li><SiteLink href="/admin/milestones">Launch milestones</SiteLink></li>
    </ul>
  </main>;
}
