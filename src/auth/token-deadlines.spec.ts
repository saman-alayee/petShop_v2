import {
  computeAbsoluteExpiresAt,
  computeCappedExpiry,
  computeSessionExpiresAt,
} from './services/token-deadlines';

describe('token deadlines', () => {
  const loginAt = new Date('2026-11-17T12:00:00Z');

  it('computes absolute 24h deadline', () => {
    const absolute = computeAbsoluteExpiresAt(loginAt, 86_400);
    expect(absolute.toISOString()).toBe('2026-11-18T12:00:00.000Z');
  });

  it('caps access at absolute deadline', () => {
    const absolute = new Date(loginAt.getTime() + 60_000);
    const access = computeCappedExpiry(loginAt, 900, absolute);
    expect(access.getTime()).toBe(absolute.getTime());
  });

  it('session expiry is min(absolute, access)', () => {
    const access = new Date(loginAt.getTime() + 15 * 60_000);
    const expiresAt = computeSessionExpiresAt(loginAt, access, 86_400);
    expect(expiresAt.getTime()).toBe(access.getTime());
  });
});
