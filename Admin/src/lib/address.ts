// One address format for every screen. A copy of Common/src/utils/address.ts: keep the two in step.
//   formatAddress: "Walgreens, 2924 Chamberlayne Ave, Richmond, VA 23222"
//                  "609 Beauregard Dr SE, Leesburg, VA 20175"
//   shortPlace:    "Walgreens, Richmond" / "609 Beauregard Dr SE, Leesburg"
// Also tidies older addresses: drops the country and county, writes the state
// as its two letters next to the ZIP, joins "609, Beauregard Drive", writes the
// street type and direction short ("Drive Southeast" → "Dr SE"), and drops a
// street written twice ("609 Beauregard Drive Southeast, 609 Beauregard Dr SE").
// Replaces OL's formatTripAddress.

const STATE_CODES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT',
  delaware: 'DE', 'district of columbia': 'DC', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL',
  indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT',
  nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA',
  'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
  vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY',
  'puerto rico': 'PR',
};
const CODES = new Set(Object.values(STATE_CODES));
const ZIP = /^\d{5}(-\d{4})?$/;
const REGION = /^[A-Z]{2}( \d{5}(-\d{4})?)?$/;

const houseNumber = (part: string) => part.match(/^(\d+[A-Za-z]?)\s/)?.[1];

// Street type and direction written short, as Google and the post office do
// ("Beauregard Drive Southeast" → "Beauregard Dr SE"). From OL's
// formatTripAddress, without its periods.
const STREET_TYPES: Record<string, string> = {
  road: 'Rd', drive: 'Dr', street: 'St', avenue: 'Ave', boulevard: 'Blvd', court: 'Ct', lane: 'Ln',
  parkway: 'Pkwy', place: 'Pl', terrace: 'Ter', highway: 'Hwy', circle: 'Cir', trail: 'Trl',
};
const DIRECTIONS: Record<string, string> = {
  north: 'N', south: 'S', east: 'E', west: 'W', northeast: 'NE', northwest: 'NW', southeast: 'SE', southwest: 'SW',
};
function shortStreet(street: string) {
  return street
    .replace(/\b(Northeast|Northwest|Southeast|Southwest|North|South|East|West)$/i, (d) => DIRECTIONS[d.toLowerCase()] ?? d)
    .replace(
      /\b(Road|Drive|Street|Avenue|Boulevard|Court|Lane|Parkway|Place|Terrace|Highway|Circle|Trail)(?=(\s+(N|S|E|W|NE|NW|SE|SW))?$)/i,
      (t) => STREET_TYPES[t.toLowerCase()] ?? t,
    );
}

function addressParts(address: string): string[] {
  let parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  parts = parts.filter((p) => !/^(united states( of america)?|usa|us)$/i.test(p) && !/\bcounty$/i.test(p));
  if (parts.length > 1 && /^\d+[A-Za-z]?$/.test(parts[0]!)) parts = [`${parts[0]} ${parts[1]}`, ...parts.slice(2)];
  // The same street twice: keep the second (the post office's short form).
  for (let i = 0; i + 1 < parts.length; i++) {
    const n = houseNumber(parts[i]!);
    if (n && n === houseNumber(parts[i + 1]!)) parts.splice(i, 1);
  }
  const out: string[] = [];
  for (const raw of parts) {
    const p = houseNumber(raw) ? shortStreet(raw) : raw;
    const withZip = p.match(/^([A-Za-z ]+?)\s+(\d{5}(?:-\d{4})?)$/);
    const name = (withZip ? withZip[1]! : p).toLowerCase();
    const code = STATE_CODES[name] ?? (/^[A-Za-z]{2}$/.test(name) && CODES.has(name.toUpperCase()) ? name.toUpperCase() : null);
    if (code) {
      out.push(withZip ? `${code} ${withZip[2]}` : code);
    } else if (ZIP.test(p) && out.length) {
      out[out.length - 1] = `${out[out.length - 1]} ${p}`;
    } else {
      out.push(p);
    }
  }
  return out;
}

/** The full address in one format, e.g. "609 Beauregard Dr SE, Leesburg, VA 20175". */
export function formatAddress(address: string | null | undefined) {
  if (!address) return '—';
  const parts = addressParts(address);
  return parts.length ? parts.join(', ') : address;
}

/** Place or street, then town, e.g. "Walgreens, Richmond" or "609 Beauregard Dr SE, Leesburg". */
export function shortPlace(address: string | null | undefined) {
  if (!address) return '—';
  const parts = addressParts(address)
    .filter((p) => !REGION.test(p))
    .map((p) => p.replace(/\s+\d{5}(-\d{4})?$/, ''));
  if (parts.length === 0) return address;
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]}, ${parts[parts.length - 1]}`;
}
