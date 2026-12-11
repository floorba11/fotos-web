import { APERTURE } from "@/lib/aperture";

export function Logo() {
  return (
    <>
      <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path d={APERTURE} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="brand-text">
        <span className="brand-name">floorba11</span>
        <span className="brand-sub">Luc Maradan · Fotografie</span>
      </span>
    </>
  );
}
