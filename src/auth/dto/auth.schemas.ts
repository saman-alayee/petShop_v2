import { z } from 'zod';
import { NEW_PASSWORD_LENGTH } from '../../common/crypto/password';
import { PRODUCTION_PERMISSIONS } from '../../common/permissions/catalog';

export const roleSchema = z.enum([
  'customer',
  'seller',
  'pet_lister',
  'shelter_operator',
  'admin',
]);

export const sessionStatusSchema = z.enum(['active', 'suspended']);

export const permissionSchema = z.enum(PRODUCTION_PERMISSIONS);

export const profileInputSchema = z
  .object({
    firstName: z.string().trim().min(1).max(100).nullable().optional(),
    lastName: z.string().trim().min(1).max(100).nullable().optional(),
    email: z.string().trim().email().max(254).nullable().optional(),
    address: z.string().trim().min(1).max(500).nullable().optional(),
  })
  .strict();

export const credentialInputSchema = z
  .object({
    identifier: z.string().min(3).max(254),
    password: z.string().min(1).max(128),
    continuation: z.string().max(2048).regex(/^\//).optional(),
  })
  .strict();

export const recoveryInputSchema = z
  .object({
    identifier: z.string().min(3).max(254),
  })
  .strict();

export const tokenInputSchema = z
  .object({
    token: z.string().min(16).max(2048),
  })
  .strict();

export const resetInputSchema = z
  .object({
    token: z.string().min(16).max(2048),
    password: z
      .string()
      .min(NEW_PASSWORD_LENGTH.minLength)
      .max(NEW_PASSWORD_LENGTH.maxLength),
  })
  .strict();

export const refreshInputSchema = z
  .object({
    refreshToken: z.string().min(1),
  })
  .strict();

export type ProfileInput = z.infer<typeof profileInputSchema>;
export type CredentialInput = z.infer<typeof credentialInputSchema>;
export type RecoveryInput = z.infer<typeof recoveryInputSchema>;
export type TokenInput = z.infer<typeof tokenInputSchema>;
export type ResetInput = z.infer<typeof resetInputSchema>;
export type RefreshInput = z.infer<typeof refreshInputSchema>;
export type Role = z.infer<typeof roleSchema>;
