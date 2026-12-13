import { createContext, useCallback, useContext, useState } from "react";

/**
 * A tiny in-page router for the demo. The real app uses Next.js routing;
 * the demo keeps the current "page address" in memory so it also works
 * inside a sandboxed preview frame.
 */
interface RouterState {
  path: string;
  search: string;
  push: (href: string) => void;
}

const Ctx = createContext<RouterState>({ path: "/", search: "", push: () => {} });

export function DemoRouter({ children, initial = "/" }: { children: React.ReactNode; initial?: string }) {
  const [loc, setLoc] = useState(() => split(initial));
  const push = useCallback((href: string) => {
    setLoc((prev) => {
      const next = split(href.startsWith("?") ? prev.path + href : href);
      if (next.path !== prev.path) window.scrollTo({ top: 0 });
      return next;
    });
  }, []);
  return <Ctx.Provider value={{ ...loc, push }}>{children}</Ctx.Provider>;
}

function split(href: string) {
  const [path, search = ""] = href.split("?");
  return { path: path || "/", search };
}

export const useDemoRouter = () => useContext(Ctx);
