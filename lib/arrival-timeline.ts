import { ORIGIN } from "./sky/origin-timeline.ts";
/** Artistic transition: the population estimate is not live participation data. */
export const POPULATION_ESTIMATE = 8_200_000_000;
/** The cinematic flight (lib/sky/cinematic.ts) lands the count on one as the gold ring draws round the Earth. */
export const ARRIVAL_DURATION_MS = 9200;
/**
 * How far the camera has flown in towards the Earth, 0..1. It begins when the
 * origin hands over to the real sky - the Earth does not exist on screen
 * before that - and lands with the count, so the descent from eight billion to
 * one is also a descent through space to the planet. Kept apart from
 * arrivalFrame so that frame's shape stays exactly what it was.
 */
export function arrivalApproach(elapsed: number) {
  const time = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const start = ORIGIN.realSky * 1000;
  return Math.min(1, Math.max(0, (time - start) / (ARRIVAL_DURATION_MS - start)));
}
export function arrivalFrame(elapsed: number) {
  const time = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const phase = time < 2200 ? "birth" : time < 3000 ? "population" : time < ARRIVAL_DURATION_MS ? "countdown" : "landed";
  // Ease-in: the count lingers in the billions and millions for most of the
  // flight and falls through the thousands only as the Earth is reached.
  const progress = Math.min(1, Math.max(0, (time - 3000) / (ARRIVAL_DURATION_MS - 3000)));
  const eased = Math.pow(progress, 1.6);
  return {phase, value: phase === "landed" ? 1 : Math.max(2, Math.round(Math.exp(Math.log(POPULATION_ESTIMATE) * (1 - eased))))};
}
