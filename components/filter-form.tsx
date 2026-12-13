"use client";

import { usePathname, useRouter } from "next/navigation";

/** A filter bar: on submit it puts the chosen filters in the page address and reloads the view. */
export function FilterForm({ children, className }: { children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const p = new URLSearchParams();
        new FormData(e.currentTarget).forEach((v, k) => {
          if (typeof v === "string" && v) p.set(k, v);
        });
        router.push(`${path}?${p.toString()}`);
      }}
    >
      {children}
    </form>
  );
}
