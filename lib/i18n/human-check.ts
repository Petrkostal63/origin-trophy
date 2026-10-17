/**
 * The two lines the sign-up human check needs (components/turnstile-widget.tsx).
 * Czech and English by hand; the rest read English until translated.
 */
export type HumanCheckCopy={humanCheckWaiting:string;humanCheckFailed:string};
const en:HumanCheckCopy={humanCheckWaiting:"One moment: we are checking that you are not a robot. Then press the button again.",
  humanCheckFailed:"The robot check did not go through. It has been run again; please try once more."};
const cs:HumanCheckCopy={humanCheckWaiting:"Moment, ověřujeme, že nejsi robot. Pak tlačítko stiskni znovu.",
  humanCheckFailed:"Ověření, že nejsi robot, neprošlo. Spustili jsme ho znovu, zkus to prosím ještě jednou."};
export const humanCheckCopy=(locale:string):HumanCheckCopy=>locale==="cs"?cs:en;
