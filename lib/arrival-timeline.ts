/** Artistic transition: the population estimate is not live participation data. */
export const POPULATION_ESTIMATE = 8_200_000_000;
export const ARRIVAL_DURATION_MS = 6400;
export function arrivalFrame(elapsed: number) {
  const time = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0);
  const phase = time < 2200 ? "birth" : time < 3000 ? "population" : time < ARRIVAL_DURATION_MS ? "countdown" : "landed";
  const progress = Math.min(1, Math.max(0, (time - 3000) / 3400));
  const eased = 1 - Math.pow(1 - progress, 1.7);
  return {phase, value: phase === "landed" ? 1 : Math.max(2, Math.round(Math.exp(Math.log(POPULATION_ESTIMATE) * (1 - eased))))};
}
