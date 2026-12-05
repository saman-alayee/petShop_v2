export function computeAbsoluteExpiresAt(
  loginAt: Date,
  sessionAbsoluteTtlSeconds: number,
): Date {
  return new Date(loginAt.getTime() + sessionAbsoluteTtlSeconds * 1000);
}

export function computeCappedExpiry(
  now: Date,
  ttlSeconds: number,
  absoluteExpiresAt: Date,
): Date {
  const candidate = new Date(now.getTime() + ttlSeconds * 1000);
  return candidate < absoluteExpiresAt ? candidate : absoluteExpiresAt;
}

/** Application session expiry: min(login+24h absolute, access expiry). */
export function computeSessionExpiresAt(
  loginAt: Date,
  accessTokenExpiresAt: Date,
  sessionAbsoluteTtlSeconds: number,
): Date {
  const absolute = computeAbsoluteExpiresAt(loginAt, sessionAbsoluteTtlSeconds);
  return absolute < accessTokenExpiresAt ? absolute : accessTokenExpiresAt;
}
