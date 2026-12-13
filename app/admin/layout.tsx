import { PortalShell } from "@/components/shell/portal-shell";
import { requireProfile } from "@/lib/auth/session";

const NAV = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/assumptions", label: "Cycle Assumptions" },
  { href: "/admin/animals", label: "Animals" },
  { href: "/admin/costs", label: "Cycle Costs" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/messages", label: "SMS & WhatsApp" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/settings", label: "Coops & Logins" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireProfile("asalvest_admin");
  return (
    <PortalShell portalName="Admin portal" userLabel={profile.full_name ?? profile.email ?? ""} nav={NAV}>
      {children}
    </PortalShell>
  );
}
