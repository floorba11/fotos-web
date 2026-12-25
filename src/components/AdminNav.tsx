import Link from "next/link";
import "@/styles/admin.css";

const LINKS = [
  { href: "/statistik", label: "Statistik" },
  { href: "/statistik/alben", label: "Alben" },
  { href: "/statistik/aufraeumen", label: "Aufräumen" },
  { href: "/statistik/startseite", label: "Startseite" },
  { href: "/statistik/werkzeuge", label: "Werkzeuge" },
] as const;

/** Reiter des Admin-Bereichs (alles unter /statistik, gleiches Passwort) */
export function AdminNav({ active }: { active: (typeof LINKS)[number]["href"] }) {
  return (
    <nav className="adm-nav" aria-label="Admin-Bereich">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={l.href === active ? "adm-tab adm-active" : "adm-tab"} aria-current={l.href === active ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Rückmeldung nach dem Speichern (?ok=…) */
export function AdminNotice({ text }: { text: string | null | undefined }) {
  return text ? (
    <p className="adm-notice" role="status">
      {text}
    </p>
  ) : null;
}
