"use client";

import { useEffect } from "react";

const ENDPOINT = { album: "/api/stats/view", athlet: "/api/stats/athlet" } as const;

/** Meldet den Aufruf eines Albums oder einer Athletenseite einmal pro Browser-Tab. Keine Cookies, nichts Persönliches. */
export function ViewBeacon({ albumId, athleteId }: { albumId?: string; athleteId?: string }) {
  const kind = albumId ? "album" : "athlet";
  const id = albumId ?? athleteId;
  useEffect(() => {
    if (!id) return;
    const key = kind === "album" ? `fotos:gesehen:${id}` : `fotos:gesehen:athlet:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // ohne sessionStorage (z.B. privater Modus mancher Browser) trotzdem zählen
    }
    const body = new Blob([id], { type: "text/plain" });
    if (!navigator.sendBeacon?.(ENDPOINT[kind], body)) {
      fetch(ENDPOINT[kind], { method: "POST", body, keepalive: true }).catch(() => {});
    }
  }, [id, kind]);
  return null;
}
