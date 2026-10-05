import { notFound } from "next/navigation";
import { readViewer } from "@/lib/auth/viewer";
import { canAdminister } from "@/lib/auth/roles";
import { getLanguage } from "@/lib/i18n/server";
import { launchAdminCopy } from "@/lib/i18n/launch-admin";
import { LaunchMilestonesBoard } from "@/components/launch-milestones-board";

export const dynamic="force-dynamic";

/**
 * Launch milestones with ready-to-post texts. As on the administration home,
 * anyone who is not an administrator gets `notFound()`: to everyone else this
 * route does not exist. The check here decides only what renders; the data and
 * the recording come from `POST /api/admin/milestones`, which authorises on the
 * server by itself and is the only thing that can write.
 */
export default async function AdminMilestonesPage() {
  const viewer=await readViewer();
  if(!viewer||!canAdminister(viewer.platformRole))notFound();
  const {locale}=await getLanguage();
  const copy=launchAdminCopy(locale);
  return <main className="flow-page flow-wide" lang={locale==="cs"?"cs":"en"} dir="ltr">
    <div className="page-kicker">Administration</div>
    <h1>{copy.title}</h1>
    <p className="flow-intro">{copy.intro}</p>
    <p className="flow-note">{copy.check}</p>
    {locale!=="cs"&&locale!=="en"&&<p className="flow-note">{copy.fallback}</p>}
    <LaunchMilestonesBoard copy={copy} locale={locale==="cs"?"cs":"en"}/>
  </main>;
}
