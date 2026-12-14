import { NavLink } from "@mantine/core";
import { usePageContext } from "vike-react/usePageContext";

export function Link({ href, label }: { href: string; label: string }) {
  const pageContext = usePageContext();
  const activePath = typeof window === "undefined" ? pageContext.urlPathname : window.location.pathname;
  const isActive = href.endsWith("/")
    ? activePath === href
    : activePath === href || activePath.startsWith(`${href}/`);
  return <NavLink href={href} label={label} active={isActive} data-vike-reload />;
}
