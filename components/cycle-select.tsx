"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/form";

export function CycleSelect({ cycles, value, allowAll = true }: { cycles: { id: string; name: string }[]; value: string; allowAll?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <Select
      aria-label="Cycle"
      className="w-auto min-w-40"
      value={value}
      onChange={(e) => {
        const p = new URLSearchParams(params.toString());
        p.set("cycle", e.target.value);
        p.delete("tag");
        router.push(`${path}?${p.toString()}`);
      }}
    >
      {allowAll && <option value="all">All cycles</option>}
      {cycles.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </Select>
  );
}
