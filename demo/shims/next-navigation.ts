import { useMemo } from "react";
import { useDemoRouter } from "../router";

export function usePathname() {
  return useDemoRouter().path;
}
export function useSearchParams() {
  const { search } = useDemoRouter();
  return useMemo(() => new URLSearchParams(search), [search]);
}
export function useRouter() {
  const r = useDemoRouter();
  return { push: r.push, replace: r.push, refresh: () => {}, back: () => {}, forward: () => {}, prefetch: () => {} };
}
export function redirect(href: string): never {
  throw new Error(`redirect to ${href} is not available in demo mode`);
}
export function notFound(): never {
  throw new Error("Not found");
}
