// UK postcode helpers
const FULL = /^([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})$/;

export function normalisePostcode(input: string): string | null {
  const s = input.toUpperCase().replace(/\s+/g, "");
  const m = s.match(FULL);
  return m ? `${m[1]} ${m[2]}` : null;
}

export function outwardCode(postcode: string): string | null {
  const n = normalisePostcode(postcode);
  return n ? n.split(" ")[0] : null;
}

/** Does the outward code match a zone list like "N3, N2, NW4"? Exact outward-code match. */
export function zoneMatches(zonePostcodes: string, postcode: string): boolean {
  const out = outwardCode(postcode);
  if (!out) return false;
  return zonePostcodes.split(/[,\s]+/).map((z) => z.trim().toUpperCase()).filter(Boolean).includes(out);
}
