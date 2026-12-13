import type { AnchorHTMLAttributes } from "react";
import { useDemoRouter } from "../router";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; scroll?: boolean; prefetch?: boolean; replace?: boolean };

export default function Link({ href, scroll: _s, prefetch: _p, replace: _r, onClick, children, ...rest }: Props) {
  const r = useDemoRouter();
  return (
    <a
      href="#"
      {...rest}
      onClick={(e) => {
        onClick?.(e);
        e.preventDefault();
        r.push(String(href));
      }}
    >
      {children}
    </a>
  );
}
