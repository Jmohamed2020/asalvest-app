/** Small helpers to read typed values out of a submitted form. */
export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  const s = typeof v === "string" ? v.trim() : "";
  return s === "" ? null : s;
};
export const numOrNull = (fd: FormData, k: string) => {
  const s = str(fd, k);
  if (s == null) return null;
  const n = parseFloat(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};
export const pct = (fd: FormData, k: string) => {
  const n = numOrNull(fd, k);
  return n == null ? null : n / 100;
};
export const bool = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "Y" || v === "yes";
};
