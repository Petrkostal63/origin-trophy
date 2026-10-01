import { test } from "node:test";
import assert from "node:assert/strict";
import { InterfaceAudio } from "../lib/interface-audio.ts";
import { experienceLabels } from "../lib/i18n/experience.ts";
import { locales } from "../lib/i18n/locales.ts";
function fixture() {
  let state: AudioContextState = "suspended", created = 0, disconnected = 0;
  const times: number[] = [];
  const starts: number[] = [], stops: number[] = [], gains: number[] = [];
  const oscillators: { onended: (() => void) | null }[] = [];
  const context = {
    get state() { return state; }, currentTime: 3, destination: {},
    async resume() { state = "running"; }, async suspend() { state = "suspended"; }, async close() { state = "closed"; },
    createOscillator() {
      const oscillator = { type: "sine", frequency: { setValueAtTime(v: number) { starts.push(v); }, exponentialRampToValueAtTime() {} },
        connect() {}, disconnect() { disconnected++; }, start(at:number) { times.push(at); }, stop(at: number) { stops.push(at); }, onended: null as (() => void) | null };
      oscillators.push(oscillator); return oscillator;
    },
    createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime(v: number) { gains.push(v); }, exponentialRampToValueAtTime() {} },
      connect() {}, disconnect() { disconnected++; } }; },
  };
  const engine = new InterfaceAudio(() => { created++; return context as unknown as AudioContext; });
  return { engine, context, starts, times, stops, gains, oscillators, created: () => created, disconnected: () => disconnected };
}
test("audio is silent and creates no context until an explicit enable", async () => {
  const f = fixture();
  assert.equal(f.created(), 0); assert.equal(f.engine.play("glass", 1000), false);
  assert.equal(await f.engine.enable(), true); assert.equal(f.created(), 1);
  assert.equal(await f.engine.enable(), true); assert.equal(f.created(), 1);
  f.engine.dispose();
});
test("harp tones are quiet local harmonics, cooldown bounds hover bursts, nodes disconnect", async () => {
  const f = fixture(); await f.engine.enable();
  assert.equal(f.engine.play("glass", 1000), true);
  assert.equal(f.engine.play("glass", 1179), false);
  assert.equal(f.engine.play("metal", 1180), true);
  assert.equal(f.starts.length, 32); assert.ok(f.starts[0] > f.starts[8]);
  assert.ok(new Set(f.times).size > 3, "notes and their reflections are staggered");
  assert.ok(f.gains.every(gain => gain <= .018)); assert.ok(f.stops.every(at => at <= 3.83));
  for (const oscillator of f.oscillators) oscillator.onended?.();
  assert.equal(f.disconnected(), 64); f.engine.dispose();
});
test("hidden documents, muted preferences and disposed engines never play", async () => {
  const f = fixture(); await f.engine.enable();
  assert.equal(f.engine.play("glass", 1000, false), false);
  f.engine.disable(); assert.equal(f.engine.play("metal", 2000), false);
  await f.engine.enable(); assert.equal(f.engine.play("metal", 3000), true);
  f.engine.dispose(); assert.equal(f.context.state, "closed");
  assert.equal(f.engine.play("glass", 4000), false); assert.equal(await f.engine.enable(), false);
});
test("a late audio resume cannot undo a mute", async () => {
  const f = fixture(); let finish!: () => void;
  f.context.resume = () => new Promise<void>(resolve => { finish = resolve; });
  const enabling = f.engine.enable(); f.engine.disable(); finish();
  assert.equal(await enabling, false); assert.equal(f.engine.play("glass", 1000), false); f.engine.dispose();
});
test("unsupported or rejected audio activation is a safe false result", async () => {
  const broken = new InterfaceAudio(() => { throw new Error("unsupported"); });
  assert.equal(await broken.enable(), false); assert.equal(broken.play("glass", 1000), false);
  const f = fixture(); f.context.resume = async () => { throw new Error("gesture_required"); };
  assert.equal(await f.engine.enable(), false); assert.equal(f.engine.play("glass", 1000), false); f.engine.dispose();
});
test("every locale has a sound toggle label and an unavailable message", () => {
  for (const [locale] of locales) {
    const copy = experienceLabels(locale);
    assert.ok(copy.sound.trim().length > 0, locale); assert.ok(copy.unavailable.trim().length > 0, locale);
  }
  assert.equal(experienceLabels("cs").sound, "Zvuky rozhraní");
});

test("mute immediately stops all scheduled plucks and echoes; resume cannot replay them", async()=>{
  const f=fixture();await f.engine.enable();f.engine.play("metal",1000);
  const voices=f.oscillators.length;assert.ok(voices>0);const scheduled=f.stops.length;
  f.engine.disable();assert.equal(f.stops.length,scheduled+voices);
  assert.equal(f.disconnected(),voices*2);
  await f.engine.enable();assert.equal(f.oscillators.length,voices);
  f.engine.dispose();assert.equal(f.disconnected(),voices*2);
});
test("every locale has actionable navigation, motion and cinematic labels",()=>{
  for(const [locale] of locales){
    const c=experienceLabels(locale);
    for(const key of ["join","viewBoard","signIn","register","pause","resume","invitation"] as const) assert.ok(c[key].trim(),locale+"/"+key);
    assert.notEqual(c.pause,c.resume);
  }
  assert.equal(experienceLabels("cs").join,"Jak se zapojit");
});
