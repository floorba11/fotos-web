"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, exact, long, children }: { href: string; exact?: boolean; /** auf dem Handy ausgeblendet (zu eng) */ long?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href || path.startsWith("/album") : path.startsWith(href);
  return (
    <Link href={href} className={`nav${long ? " nav-long" : ""}${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
      {children}
    </Link>
  );
}
