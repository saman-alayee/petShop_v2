import type { Role } from '../../auth/dto/auth.schemas';
import { forbidden } from '../problems/problem';

export type OwnershipActor = {
  userId: string;
  role: Role;
  providerId?: string;
};

/** Effective ownership key: provider workspace id, else user id. */
export function effectiveOwnerId(auth: OwnershipActor): string {
  return auth.providerId ?? auth.userId;
}

/**
 * Admin bypasses ownership only (still needs permission grants).
 * Resource ownership is compared via providerId when present, else userId.
 */
export function assertOwnOrAdmin(
  auth: OwnershipActor,
  resource: { providerId?: string | null; userId?: string | null },
): void {
  if (auth.role === 'admin') {
    return;
  }
  const actorId = effectiveOwnerId(auth);
  const resourceId = resource.providerId ?? resource.userId ?? null;
  if (!resourceId || resourceId !== actorId) {
    throw forbidden('You do not own this resource.');
  }
}

export function requireProviderId(auth: OwnershipActor): string {
  if (!auth.providerId) {
    throw forbidden('Provider workspace required.');
  }
  return auth.providerId;
}
