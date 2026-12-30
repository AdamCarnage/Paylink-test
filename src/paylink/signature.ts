import { createHmac, timingSafeEqual } from 'crypto';

export const PAYLINK_WEBHOOK_SECRET = 'paylink_test_secret';

export function signRawBody(raw: Buffer): string {
  return createHmac('sha256', PAYLINK_WEBHOOK_SECRET).update(raw).digest('hex');
}

export function hasValidSignature(
  raw: Buffer | undefined,
  header: string | undefined,
): boolean {
  if (!raw || header === undefined) {
    return false;
  }

  const given = header.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(given)) {
    return false;
  }

  const expected = signRawBody(raw);
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(given, 'hex'));
}
