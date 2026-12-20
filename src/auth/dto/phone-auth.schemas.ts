import { z } from 'zod';
import { NEW_PASSWORD_LENGTH } from '../../common/crypto/password';

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const zero = digit >= '۰' ? '۰' : '٠';
    return String(digit.charCodeAt(0) - zero.charCodeAt(0));
  });
}

const phoneNumberSchema = z
  .string()
  .trim()
  .max(32)
  .transform((value) =>
    normalizeDigits(value)
      .replace(/[\s()-]/g, '')
      .replace(/^(?:\+98|0098|98)(?=9)/, '0'),
  )
  .pipe(z.string().regex(/^09\d{9}$/));

export const phoneRequestSchema = z
  .object({
    phoneNumber: phoneNumberSchema,
  })
  .strict();

export const phoneVerifySchema = phoneRequestSchema.extend({
  code: z
    .string()
    .trim()
    .transform(normalizeDigits)
    .pipe(z.string().regex(/^\d{6}$/)),
});

export const phoneLinkRequestSchema = phoneRequestSchema.extend({
  password: z.string().min(1).max(128),
});

export const phoneSignUpRequestSchema = phoneRequestSchema.extend({
  password: z
    .string()
    .min(NEW_PASSWORD_LENGTH.minLength)
    .max(NEW_PASSWORD_LENGTH.maxLength),
});

export const phoneSignUpVerifySchema = phoneVerifySchema.extend({
  registrationToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
