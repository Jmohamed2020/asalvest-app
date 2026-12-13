/** The four ASALvest message templates. {curly} words are filled in per member/animal. */
export const TEMPLATES = {
  welcome: {
    label: "Welcome at entry",
    body: "Salaam {name}! Your animal {tag} entered ASALvest at {entry_weight} kg. Over the next 90 days we will feed, treat & protect it, sending updates every 2 weeks. Your animal stays yours. Karibu ASALvest!",
  },
  progress: {
    label: "Biweekly / monthly progress update",
    body: "Salaam {name}! ASALvest update for {tag}: weight now {latest_weight} kg (+{total_gain} kg since entry). Projected sale value: KSh {projected_sale}. Your animal, your wealth - ASALvest.",
  },
  sale: {
    label: "Sale & M-Pesa payout notice",
    body: "Salaam {name}! Great news - {tag} sold today for KSh {sale_price}. Your profit share is KSh {member_share}, total payout KSh {total_payout}, sent to your M-Pesa ({mpesa_ref}). Thank you for building with ASALvest!",
  },
  custom: {
    label: "Custom broadcast",
    body: "",
  },
} as const;

export type TemplateKey = keyof typeof TEMPLATES;

export interface MergeVars {
  name: string;
  tag: string;
  entry_weight: number;
  latest_weight: number;
  total_gain: number;
  projected_sale: number;
  sale_price: number | null;
  member_share: number | null;
  total_payout: number | null;
  mpesa_ref: string | null;
}

const n0 = (v: number | null | undefined) => (v == null ? "-" : new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 }).format(Math.round(v)));
const n1 = (v: number) => new Intl.NumberFormat("en-KE", { maximumFractionDigits: 1 }).format(v);

export function renderMessage(template: TemplateKey, vars: MergeVars, customText = ""): string {
  const body = template === "custom" ? customText : TEMPLATES[template].body;
  const values: Record<string, string> = {
    name: vars.name,
    tag: vars.tag,
    entry_weight: n1(vars.entry_weight),
    latest_weight: n1(vars.latest_weight),
    total_gain: n1(vars.total_gain),
    projected_sale: n0(vars.projected_sale),
    sale_price: n0(vars.sale_price),
    member_share: n0(vars.member_share),
    total_payout: n0(vars.total_payout),
    mpesa_ref: vars.mpesa_ref ?? "pending",
  };
  return body.replace(/\{(\w+)\}/g, (m, k: string) => values[k] ?? m);
}
