import { PortalShell } from "@/components/shell/portal-shell";
import { requireProfile } from "@/lib/auth/session";
import { signOut } from "@/app/login/actions";
import { ADMIN_NAV } from "@/lib/nav";


export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile("asalvest_admin");
  return (
    <PortalShell portalName="Admin portal" userLabel={profile.full_name ?? profile.email ?? ""} nav={ADMIN_NAV} signOut={signOut}>
      {children}
    </PortalShell>
  );
}
