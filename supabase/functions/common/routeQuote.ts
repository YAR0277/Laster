export type RouteQuotePayload = {
  customerId: string;
  fromLatitude: number;
  fromLongitude: number;
  toLatitude: number;
  toLongitude: number;
  miles: number;
  fare: number;
  expiresAt: number;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(value.length / 4) * 4, '=');

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}

async function getSigningKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createRouteQuoteToken(
  payload: RouteQuotePayload,
  secret: string,
): Promise<string> {
  const key = await getSigningKey(secret);
  const encodedPayload = encoder.encode(JSON.stringify(payload));
  const signature = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encodedPayload),
  );

  return `${encodeBase64Url(encodedPayload)}.${encodeBase64Url(signature)}`;
}

export async function verifyRouteQuoteToken(
  token: string,
  secret: string,
): Promise<RouteQuotePayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const payloadBytes = decodeBase64Url(parts[0]);
    const signature = decodeBase64Url(parts[1]);
    const key = await getSigningKey(secret);

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      signature,
      payloadBytes,
    );

    if (!valid) return null;

    const payload = JSON.parse(decoder.decode(payloadBytes)) as RouteQuotePayload;

    if (
      typeof payload.customerId !== 'string' ||
      !Number.isFinite(payload.fromLatitude) ||
      !Number.isFinite(payload.fromLongitude) ||
      !Number.isFinite(payload.toLatitude) ||
      !Number.isFinite(payload.toLongitude) ||
      !Number.isFinite(payload.miles) ||
      payload.miles < 0 ||
      !Number.isFinite(payload.fare) ||
      payload.fare < 0 ||
      !Number.isFinite(payload.expiresAt)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}
