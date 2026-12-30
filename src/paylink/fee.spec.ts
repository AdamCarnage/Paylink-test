import { paylinkFee } from './fee';

describe('paylinkFee', () => {
  it('uses the TZS 100 minimum below 10,000', () => {
    expect(paylinkFee(1000)).toBe(100);
    expect(paylinkFee(9999)).toBe(100);
  });

  it('is 1% rounded down once that exceeds the minimum', () => {
    expect(paylinkFee(10000)).toBe(100);
    expect(paylinkFee(19999)).toBe(199);
    expect(paylinkFee(20000)).toBe(200);
    expect(paylinkFee(5_000_000)).toBe(50_000);
  });
});
