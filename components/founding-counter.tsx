import { foundingCounter, type FoundingPlacesData } from "@/lib/founding-counter";
import type { Messages } from "@/lib/i18n/en";

/**
 * "7 of 10 places left at EUR 25. Next: EUR 50." plus the rule that makes it
 * true, from confirmed entries only. Renders nothing at all when the count
 * cannot be read: no timer, no placeholder, no guess.
 */
export function FoundingCounter({places,t,locale,className}:{places:FoundingPlacesData|null;t:Messages;locale:string;className?:string}) {
  const counter=foundingCounter(places,t,locale);
  if(!counter)return null;
  return <p className={className?`founding-counter ${className}`:"founding-counter"}><strong>{counter.text}</strong> <span>{counter.rule}</span></p>;
}
