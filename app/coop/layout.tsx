import { PortalShell } from "@/components/shell/portal-shell";
import { requireProfile } from "@/lib/auth/session";
import { signOut } from "@/app/login/actions";
import { COOP_NAV } from "@/lib/nav";


export default async function CoopLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile("cooperative_user");
  return (
    <PortalShell portalName={profile.cooperative?.name ?? "Cooperative portal"} userLabel={profile.full_name ?? profile.email ?? ""} nav={COOP_NAV} signOut={signOut}>
      {children}
    </PortalShell>
  );
}
