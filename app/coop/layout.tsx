import { PortalShell } from "@/components/shell/portal-shell";
import { requireProfile } from "@/lib/auth/session";

const NAV = [
  { href: "/coop", label: "Dashboard", exact: true },
  { href: "/coop/intake", label: "Register Animal" },
  { href: "/coop/animals", label: "Animals & Statements" },
];

export default async function CoopLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile("cooperative_user");
  return (
    <PortalShell portalName={profile.cooperative?.name ?? "Cooperative portal"} userLabel={profile.full_name ?? profile.email ?? ""} nav={NAV}>
      {children}
    </PortalShell>
  );
}
