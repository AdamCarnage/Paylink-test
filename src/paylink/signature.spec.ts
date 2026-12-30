import { hasValidSignature, signRawBody } from './signature';

const EXAMPLE_BODY = Buffer.from(
  '{"payment_id": "pay_123", "status": "SUCCESS", "provider_txn_id": "MP9001", "amount": 10000}',
);

describe('callback signature', () => {
  it('accepts HMAC-SHA256 hex of the raw body with paylink_test_secret', () => {
    const signature = signRawBody(EXAMPLE_BODY);
    expect(signature).toBe(
      '55fbf11d86ddbf705e20f5fc61c664c583c677608ad5b06977fefc4ac72beb37',
    );
    expect(hasValidSignature(EXAMPLE_BODY, signature)).toBe(true);
    expect(hasValidSignature(EXAMPLE_BODY, signature.toUpperCase())).toBe(true);
  });

  it('rejects a missing, short, or altered signature', () => {
    expect(hasValidSignature(EXAMPLE_BODY, undefined)).toBe(false);
    expect(hasValidSignature(EXAMPLE_BODY, 'abc')).toBe(false);
    expect(hasValidSignature(EXAMPLE_BODY, signRawBody(Buffer.from('{}')))).toBe(
      false,
    );
    expect(hasValidSignature(undefined, signRawBody(EXAMPLE_BODY))).toBe(false);
  });
});
