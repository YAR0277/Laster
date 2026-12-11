const STATE_ABBREVIATIONS: Record<string, string> = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR',
  California: 'CA', Colorado: 'CO', Connecticut: 'CT', Delaware: 'DE',
  Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID',
  Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS',
  Kentucky: 'KY', Louisiana: 'LA', Maine: 'ME', Maryland: 'MD',
  Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN',
  Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE',
  Nevada: 'NV', 'New Hampshire': 'NH', 'New Jersey': 'NJ',
  'New Mexico': 'NM', 'New York': 'NY', 'North Carolina': 'NC',
  'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR',
  Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', Tennessee: 'TN', Texas: 'TX', Utah: 'UT',
  Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
  'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY',
  'District of Columbia': 'DC',
};

const STREET_ABBREVIATIONS: Record<string, string> = {
  Road: 'Rd.', Drive: 'Dr.', Street: 'St.', Avenue: 'Ave.',
  Boulevard: 'Blvd.', Court: 'Ct.', Lane: 'Ln.',
  Parkway: 'Pkwy.', Place: 'Pl.', Terrace: 'Ter.',
  Highway: 'Hwy.', Circle: 'Cir.', Trail: 'Trl.',
};

const DIRECTION_ABBREVIATIONS: Record<string, string> = {
  North: 'N', South: 'S', East: 'E', West: 'W',
  Northeast: 'NE', Northwest: 'NW',
  Southeast: 'SE', Southwest: 'SW',
};

const normalizeStreet = (street: string): string => {
  return street
    .replace(
      /\b(Road|Drive|Street|Avenue|Boulevard|Court|Lane|Parkway|Place|Terrace|Highway|Circle|Trail)(?=\s+(?:North|South|East|West|Northeast|Northwest|Southeast|Southwest|N|S|E|W|NE|NW|SE|SW)$|$)/i,
      (value) =>
        STREET_ABBREVIATIONS[
          value[0].toUpperCase() + value.slice(1).toLowerCase()
        ] ?? value
    )
    .replace(
      /\b(Northeast|Northwest|Southeast|Southwest|North|South|East|West)$/i,
      (value) =>
        DIRECTION_ABBREVIATIONS[
          value[0].toUpperCase() + value.slice(1).toLowerCase()
        ] ?? value
    );
};

export const formatTripAddress = (
  address: string | null | undefined
): string => {
  if (!address?.trim()) return '';

  const parts = address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const stateIndex = parts.findIndex(
    (part) => STATE_ABBREVIATIONS[part] != null
  );

  const postalIndex = parts.findIndex(
    (part) => /^\d{5}(?:-\d{4})?$/.test(part)
  );

  const countyIndex = parts.findIndex(
    (part) => /\bcounty\b/i.test(part)
  );

  const countryIndex = parts.findIndex(
    (part) => /^(United States|USA|US)$/i.test(part)
  );

  const cityIndex =
    countyIndex > 0
      ? countyIndex - 1
      : stateIndex > 0
        ? stateIndex - 1
        : postalIndex > 0
          ? postalIndex - 1
          : -1;

  const numberIndex = parts.findIndex(
    (part) => /^\d+[A-Za-z]?$/.test(part)
  );

  let streetLine = '';

  if (numberIndex >= 0 && numberIndex + 1 < parts.length) {
    const streetNumber = parts[numberIndex];
    const street = normalizeStreet(parts[numberIndex + 1]);
    const placeName = parts.slice(0, numberIndex).join(', ');

    streetLine = [
      placeName,
      `${streetNumber} ${street}`,
    ].filter(Boolean).join(', ');
  } else if (cityIndex > 0) {
    const streetParts = parts.slice(0, cityIndex);

    if (streetParts.length > 0) {
      const lastIndex = streetParts.length - 1;

      streetParts[lastIndex] = normalizeStreet(
        streetParts[lastIndex]
      );

      streetLine = streetParts.join(', ');
    }
  }

  const city = cityIndex >= 0 ? parts[cityIndex] : '';
  const postalCode = postalIndex >= 0 ? parts[postalIndex] : '';

  // Omit state and country for U.S. addresses.
  const isUS =
    countryIndex >= 0 ||
    stateIndex >= 0;

  return [
    streetLine,
    city,
    !isUS && stateIndex >= 0
      ? STATE_ABBREVIATIONS[parts[stateIndex]]
      : '',
    postalCode,
    !isUS && countryIndex >= 0
      ? parts[countryIndex]
      : '',
  ]
    .filter(Boolean)
    .join(', ');
};
