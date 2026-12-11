"use client";

import { useRouter } from "next/navigation";
import type { Person } from "@/lib/immich";
import "@/styles/player-filter.css";

/** «Zusammen auf dem Foto»: zweite Person wählen, dann zeigt die Seite nur gemeinsame Fotos (?mit=<id>) */
export function TogetherPicker({ personId, people, partnerId }: { personId: string; people: Person[]; partnerId: string | null }) {
  const router = useRouter();
  return (
    <label className="together">
      <span>Zusammen auf dem Foto mit</span>
      <select
        value={partnerId ?? ""}
        onChange={(e) => router.push(`/spieler/${personId}${e.target.value ? `?mit=${e.target.value}` : ""}`, { scroll: false })}
      >
        <option value="">Person wählen …</option>
        {people
          .filter((p) => p.id !== personId)
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
    </label>
  );
}
