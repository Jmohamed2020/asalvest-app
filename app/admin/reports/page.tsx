import Link from "next/link";
import { FileText, TrendingUp, PieChart, Users, HeartHandshake, Wallet } from "lucide-react";
import { PageHeader } from "@/components/shell/portal-shell";
import { Card, CardContent } from "@/components/ui/card";

const REPORTS = [
  { href: "statement", icon: FileText, title: "Individual Member Statement", text: "Receipt-style statement per animal: weights, vet history, Takaful, costs, 70/30 split and M-Pesa payout." },
  { href: "pnl", icon: TrendingUp, title: "ASALvest Profit & Loss", text: "ASALvest's 30% share and cost recovery minus operating expenses, by cycle, month or date range." },
  { href: "cost-analysis", icon: PieChart, title: "Operating Cost & Cost-of-Gain", text: "Spend by category, cost per head per day and cost per kg gained versus the benchmark." },
  { href: "cooperatives", icon: Users, title: "Cooperative & Herd Performance", text: "Side-by-side head count, ADG, mortality and payouts per cooperative." },
  { href: "inclusion", icon: HeartHandshake, title: "Gender & Youth Inclusion", text: "Share of women and youth members, animals they own and money paid to them. For donors." },
  { href: "cashflow", icon: Wallet, title: "Cash Flow & Payouts Aging", text: "Capital tied up, unpaid member balances, advances and expected sale income by exit date." },
];

export default function ReportsIndex() {
  return (
    <>
      <PageHeader title="Reports" description="Every report can be filtered, exported to CSV (opens in Excel) and printed or saved as PDF." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={`/admin/reports/${r.href}`} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardContent className="flex gap-3 pt-5">
                <r.icon className="mt-0.5 h-6 w-6 shrink-0 text-brand" />
                <div>
                  <div className="font-semibold text-slate-900 group-hover:text-brand">{r.title}</div>
                  <p className="mt-1 text-sm text-slate-500">{r.text}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
