export interface CoopAnimal {
  id: string;
  tag_id: string;
  breed: string;
  sex_class: string;
  entry_date: string;
  entry_weight: number;
  entry_value: number;
  status: "Active" | "Sold" | "Died";
  cycle_id: string;
  member: { full_name: string; phone: string; gender: string; is_youth: boolean } | null;
  weight_logs: { day_number: number; weight_kg: number }[];
  payouts: { sale_date: string | null; final_sale_weight: number | null; is_paid: boolean } | null;
}

export function shapeCoopAnimals(animals: CoopAnimal[]) {
  return animals.map((a) => {
    const ws = [...(a.weight_logs ?? [])].sort((x, y) => x.day_number - y.day_number);
    const last = ws[ws.length - 1];
    const latest = a.status === "Sold" && a.payouts?.final_sale_weight ? Number(a.payouts.final_sale_weight) : last ? Number(last.weight_kg) : Number(a.entry_weight);
    return { ...a, latestWeight: latest, latestDay: last?.day_number ?? null, gain: latest - Number(a.entry_weight) };
  });
}
export type ShapedCoopAnimal = ReturnType<typeof shapeCoopAnimals>[number];
