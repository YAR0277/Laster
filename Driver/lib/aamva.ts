// Reads the PDF417 barcode on the back of a US or Canadian driver's license
// (the AAMVA card standard): each field is a 3-letter code followed by its
// value, one field per line.

export type LicenseData = {
  licenseNumber: string; // DAQ
  firstName: string; // DAC (older cards: DCT or DAA)
  lastName: string; // DCS (older cards: DAA)
  state: string; // DAJ, two letters
  dateOfBirth: string; // DBB, as MM/DD/YYYY
  expires: string; // DBA, as MM/DD/YYYY
};

function field(text: string, code: string): string {
  // A field starts a line, or follows the "DL" subfile marker.
  const m = text.match(new RegExp(`(?:^|[\\n\\r\\x1e]|DL)${code}([^\\n\\r\\x1e]*)`));
  return m ? m[1].trim() : '';
}

/** "SMITH-JONES" → "Smith-Jones". */
function nameCase(s: string) {
  return s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());
}

/** 8 digits, MMDDYYYY (US) or YYYYMMDD (Canada) → MM/DD/YYYY. */
function date(raw: string, canadian: boolean): string {
  const d = raw.replace(/\D/g, '');
  if (d.length !== 8) return '';
  const yearFirst = canadian || Number(d.slice(0, 2)) > 12;
  const [mm, dd, yyyy] = yearFirst ? [d.slice(4, 6), d.slice(6, 8), d.slice(0, 4)] : [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)];
  if (Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || Number(dd) > 31) return '';
  return `${mm}/${dd}/${yyyy}`;
}

/** The license details in a scanned barcode, or null if it isn't a license. */
export function parseLicenseBarcode(text: string): LicenseData | null {
  if (!text || (!text.includes('ANSI') && !text.includes('AAMVA'))) return null;
  const licenseNumber = field(text, 'DAQ');
  if (!licenseNumber) return null;

  let lastName = field(text, 'DCS');
  let firstName = field(text, 'DAC') || field(text, 'DCT').split(/[\s,]+/)[0] || '';
  const full = field(text, 'DAA'); // oldest cards: LAST,FIRST,MIDDLE
  if (full && (!lastName || !firstName)) {
    const [last, first] = full.split(',').map((p) => p.trim());
    lastName ||= last ?? '';
    firstName ||= first ?? '';
  }

  const canadian = field(text, 'DCG') === 'CAN';
  return {
    licenseNumber: licenseNumber.toUpperCase(),
    firstName: nameCase(firstName),
    lastName: nameCase(lastName),
    state: field(text, 'DAJ').toUpperCase().slice(0, 2),
    dateOfBirth: date(field(text, 'DBB'), canadian),
    expires: date(field(text, 'DBA'), canadian),
  };
}
