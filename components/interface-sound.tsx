"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { InterfaceAudio } from "@/lib/interface-audio";
const KEY = "ot-interface-sound-v1";
const CHANGE = "ot-sound-preference";
let memoryPreference = false;
function readPreference() {
  try { return localStorage.getItem(KEY) === "on"; } catch { return memoryPreference; }
}
function writePreference(value: boolean) {
  memoryPreference = value;
  try { localStorage.setItem(KEY, value ? "on" : "off"); } catch { /* Private mode still gets an in-memory toggle. */ }
  window.dispatchEvent(new Event(CHANGE));
}
function subscribe(notify: () => void) {
  window.addEventListener("storage", notify); window.addEventListener(CHANGE, notify);
  return () => { window.removeEventListener("storage", notify); window.removeEventListener(CHANGE, notify); };
}
export function InterfaceSound({ label, unavailable }: { label: string; unavailable: string }) {
  const enabled = useSyncExternalStore(subscribe, readPreference, () => false);
  const audio = useRef<InterfaceAudio | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const engine = new InterfaceAudio(() => new AudioContext());
    audio.current = engine;
    const hover = (event: PointerEvent) => {
      if (!event.isTrusted || event.pointerType !== "mouse" || !readPreference()) return;
      const element = event.target instanceof Element ? event.target.closest('[data-sonic="glass"]') : null;
      if (!element || (event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) return;
      engine.play("glass", performance.now(), !document.hidden);
    };
    const click = (event: MouseEvent) => {
      if (!event.isTrusted || !readPreference() || !(event.target instanceof Element)
        || event.target.closest("[data-audio-toggle]")) return;
      const action = event.target.closest("a.nav-cta, a.flow-primary-link, button[type=submit], .profile-cta");
      void engine.enable().then(ready => {
        if (ready && action) engine.play("metal", performance.now(), !document.hidden);
      });
    };
    const silence = () => { if (document.hidden || !readPreference()) engine.disable(); };
    document.addEventListener("pointerover", hover);
    document.addEventListener("click", click);
    document.addEventListener("visibilitychange", silence);
    window.addEventListener("storage", silence);
    window.addEventListener(CHANGE, silence);
    return () => {
      document.removeEventListener("pointerover", hover); document.removeEventListener("click", click);
      document.removeEventListener("visibilitychange", silence);
      window.removeEventListener("storage", silence); window.removeEventListener(CHANGE, silence);
      engine.dispose(); audio.current = null;
    };
  }, []);
  async function toggle() {
    setError(false);
    if (enabled) { writePreference(false); audio.current?.disable(); return; }
    const ready = await audio.current?.enable();
    if (!ready) { setError(true); writePreference(false); return; }
    writePreference(true);
    audio.current?.play("glass", performance.now());
  }
  return <div className="sound-preference">
    <button type="button" className="sound-toggle" data-audio-toggle aria-label={label}
      aria-pressed={enabled} title={label} onClick={toggle}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5Z"/>
        {enabled ? <><path d="M15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/></> : <path d="m16 9 6 6m0-6-6 6"/>}
      </svg><span className="sound-bars" aria-hidden="true"><i/><i/><i/></span>
    </button>
    {error && <span className="sound-error" role="status">{unavailable}</span>}
  </div>;
}

