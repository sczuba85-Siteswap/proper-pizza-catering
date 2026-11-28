export function gbp(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return "—";
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}
/** Parse "12.50" / "£12.50" into pence. Returns null for empty input, NaN-safe. */
export function parsePounds(input: FormDataEntryValue | string | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const str = String(input).replace(/[£,\s]/g, "");
  if (str === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(str)) throw new Error(`Invalid amount: ${input}`);
  return Math.round(parseFloat(str) * 100);
}
export function penceToPounds(p: number | null | undefined): string {
  return p === null || p === undefined ? "" : (p / 100).toFixed(2);
}
