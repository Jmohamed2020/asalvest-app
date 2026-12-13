"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export function NavTabs({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="mx-auto max-w-7xl overflow-x-auto px-2">
      <ul className="flex min-w-max gap-1">
        {items.map((it) => {
          const active = it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/");
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={cn(
                  "block border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                  active ? "border-white text-white" : "border-transparent text-emerald-100 hover:text-white",
                )}
              >
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
