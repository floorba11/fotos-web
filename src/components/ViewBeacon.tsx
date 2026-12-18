"use client";

import { useEffect } from "react";

const ENDPOINT = { album: "/api/stats/view", athlet: "/api/stats/athlet", foto: "/api/stats/foto" } as const;
const KEY = { album: "fotos:gesehen:", athlet: "fotos:gesehen:athlet:", foto: "fotos:gesehen:foto:" } as const;

/** Meldet einen Aufruf einmal pro Browser-Tab. Keine Cookies, nichts Persönliches. */
export function reportView(kind: keyof typeof ENDPOINT, id: string): void {
  try {
    if (sessionStorage.getItem(KEY[kind] + id)) return;
    sessionStorage.setItem(KEY[kind] + id, "1");
  } catch {
    // ohne sessionStorage (z.B. privater Modus mancher Browser) trotzdem zählen
  }
  const body = new Blob([id], { type: "text/plain" });
  if (!navigator.sendBeacon?.(ENDPOINT[kind], body)) {
    fetch(ENDPOINT[kind], { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

/** Meldet den Aufruf eines Albums oder einer Athletenseite einmal pro Browser-Tab */
export function ViewBeacon({ albumId, athleteId }: { albumId?: string; athleteId?: string }) {
  const kind = albumId ? "album" : "athlet";
  const id = albumId ?? athleteId;
  useEffect(() => {
    if (id) reportView(kind, id);
  }, [id, kind]);
  return null;
}
