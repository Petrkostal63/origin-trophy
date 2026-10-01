"use client";
import { useRef, useState } from "react";
import { shareCardPng } from "@/lib/share-download";
export function ShareCardActions({ slug, download, unavailable, retry }: {
  slug: string; download: string; unavailable: string; retry: string;
}) {
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");
  const busy = useRef(false);
  const source = `/api/share/${encodeURIComponent(slug)}`;
  async function save() {
    if (busy.current) return;
    busy.current = true; setState("loading");
    try {
      const response = await fetch(source, { cache: "no-store" });
      if (!response.ok || !response.headers.get("Content-Type")?.startsWith("image/svg+xml"))
        throw new Error("share_unavailable");
      const png = await shareCardPng(await response.blob());
      const url = URL.createObjectURL(png);
      const link = document.createElement("a");
      link.href = url; link.download = "origin-trophy-sponsored-4k.png";
      document.body.appendChild(link); link.click(); link.remove();
      // Allow the browser to begin the download before releasing the object URL.
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setState("idle");
    } catch { setState("error"); }
    finally { busy.current = false; }
  }
  return <div className="share-actions">
    <button className="profile-cta" type="button" disabled={state === "loading"} aria-busy={state === "loading"} onClick={save}>
      {state === "loading" && <span className="share-progress" aria-hidden="true">◌ </span>}{download} · 4K PNG
    </button>
    <a href={source}>{download} · SVG</a>
    {state === "error" && <p role="status">{unavailable}. {retry}</p>}
  </div>;
}
