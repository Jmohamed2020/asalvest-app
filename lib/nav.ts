import type { NavItem } from "@/components/shell/nav-tabs";

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/assumptions", label: "Cycle Assumptions" },
  { href: "/admin/animals", label: "Animals" },
  { href: "/admin/costs", label: "Cycle Costs" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/messages", label: "SMS & WhatsApp" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/settings", label: "Coops & Logins" },
];

export const COOP_NAV: NavItem[] = [
  { href: "/coop", label: "Dashboard", exact: true },
  { href: "/coop/intake", label: "Register Animal" },
  { href: "/coop/animals", label: "Animals & Statements" },
];

