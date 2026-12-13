import type { ActionResult } from "@/components/action-form";

/** A form action: a server action in the real app, a browser function in demo mode. */
export type FormAction = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
export type PlainAction = (fd: FormData) => void | Promise<void>;
export type SearchParams = Record<string, string | undefined>;
