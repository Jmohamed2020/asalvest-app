/** Turns "0722 000 000" or "722000000" into "+254722000000". */
export function normalizeKenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, "");
  let d = digits.startsWith("+") ? digits.slice(1) : digits;
  if (d.startsWith("0")) d = "254" + d.slice(1);
  else if (/^[17]\d{8}$/.test(d)) d = "254" + d;
  if (!/^254[17]\d{8}$/.test(d)) return null;
  return "+" + d;
}

