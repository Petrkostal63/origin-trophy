import type { Locale } from "@/lib/i18n/locales";
import { worldLabels } from "@/lib/i18n/experience";

/**
 * Brand humour, not destinations, participant metrics, or promised releases.
 * Mars gets the one joke of its own - its first place has been free for four
 * billion years - which offers nothing and sells nothing.
 */
export function WorldHorizons({locale}:{locale:Locale}) {
  const [earth,moon,mars,here,future,note,marsLine]=worldLabels[locale];
  return <aside className="world-horizons">
    <ul>{[[earth,here,"earth"],[moon,future,"moon"],[mars,marsLine,"mars"]].map(([name,status,kind])=>
      <li key={kind}><span className={"horizon-orb horizon-"+kind} aria-hidden="true"/><strong>{name}</strong><small>{status}</small></li>)}</ul>
    <p>{note}</p>
  </aside>;
}
