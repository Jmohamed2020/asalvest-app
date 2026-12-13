"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type ActionResult = { ok: boolean; message: string } | undefined;

/** A form that runs a server action and shows a friendly success / error message. */
export function ActionForm({
  action,
  children,
  submitLabel = "Save",
  className,
  resetOnSuccess = false,
  submitClassName,
  inline = false,
}: {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  submitClassName?: string;
  inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={cn(inline ? "flex flex-wrap items-end gap-2" : "flex flex-col gap-4", className)}>
      {children}
      <div className={cn("flex flex-wrap items-center gap-3", inline && "pb-0.5")}>
        <Button type="submit" disabled={pending} className={submitClassName}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        {state?.message && (
          <span role="status" className={cn("text-sm", state.ok ? "text-emerald-700" : "text-red-700")}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}
