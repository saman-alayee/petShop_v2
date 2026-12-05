import * as argon2 from 'argon2';

const COMMON_PASSWORDS = new Set(
  [
    'password',
    'password123',
    'password1234',
    '123456789012',
    'qwertyuiopas',
    'letmeinletmein',
    'adminadmin12',
    'welcome12345',
    'changeme1234',
    'iloveyou1234',
  ].map((p) => p.toLowerCase()),
);

export interface PasswordPolicy {
  minLength: number;
  maxLength?: number;
}

export function validatePasswordPolicy(
  password: string,
  policy: PasswordPolicy,
): { field: string; code: string }[] {
  const errors: { field: string; code: string }[] = [];
  const max = policy.maxLength ?? 128;
  if (password.length < policy.minLength) {
    errors.push({ field: 'password', code: 'TOO_SHORT' });
  }
  if (password.length > max) {
    errors.push({ field: 'password', code: 'TOO_LONG' });
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    errors.push({ field: 'password', code: 'COMMON_PASSWORD' });
  }
  return errors;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

/** Constant-ish work for unknown identifiers to reduce timing leaks. */
export async function dummyPasswordVerify(): Promise<void> {
  const dummy =
    '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  await verifyPassword(dummy, 'timing-equalization-password');
}
