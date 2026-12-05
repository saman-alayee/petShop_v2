export const PRODUCTION_PERMISSIONS = [
  'dashboard.read',
  'products.read',
  'products.create',
  'products.update',
  'products.delete',
  'pets.read',
  'pets.create',
  'pets.update',
  'pets.delete',
  'shelters.read',
  'shelters.create',
  'shelters.update',
  'shelters.delete',
  'orders.read',
  'orders.confirm',
  'orders.ship',
  'analytics.read',
  'wallet.read',
  'payouts.request',
  'admin.read',
  'orders.complete',
  'orders.refund',
  'sellers.read',
  'finance.read',
  'payouts.decide',
  'users.read',
  'reports.read',
  'reports.export',
  'moderation.read',
  'moderation.assign',
  'moderation.decide',
  'moderation.restore',
  'blog.read',
  'blog.create',
  'blog.update',
  'blog.publish',
  'blog.delete',
  'activity.read',
  'orders.cancel',
] as const;

export type Permission = (typeof PRODUCTION_PERMISSIONS)[number];

export const PRODUCTION_PERMISSION_SET = new Set<string>(
  PRODUCTION_PERMISSIONS,
);

/** Role ceiling: role alone grants nothing; grants must be explicit ∩ this set. */
export const ROLE_PERMISSION_CEILING: Record<
  'customer' | 'seller' | 'pet_lister' | 'shelter_operator' | 'admin',
  ReadonlySet<Permission>
> = {
  customer: new Set(),
  seller: new Set([
    'dashboard.read',
    'products.read',
    'products.create',
    'products.update',
    'products.delete',
    'orders.read',
    'orders.confirm',
    'orders.ship',
    'analytics.read',
    'wallet.read',
    'payouts.request',
  ]),
  pet_lister: new Set([
    'dashboard.read',
    'pets.read',
    'pets.create',
    'pets.update',
    'pets.delete',
    'analytics.read',
  ]),
  shelter_operator: new Set([
    'dashboard.read',
    'pets.read',
    'pets.create',
    'pets.update',
    'pets.delete',
    'shelters.read',
    'shelters.create',
    'shelters.update',
    'shelters.delete',
    'analytics.read',
  ]),
  admin: new Set([
    'products.read',
    'products.create',
    'products.update',
    'products.delete',
    'pets.read',
    'pets.create',
    'pets.update',
    'pets.delete',
    'shelters.read',
    'shelters.create',
    'shelters.update',
    'shelters.delete',
    'orders.read',
    'orders.confirm',
    'orders.ship',
    'orders.complete',
    'orders.refund',
    'orders.cancel',
    'admin.read',
    'sellers.read',
    'finance.read',
    'payouts.decide',
    'users.read',
    'reports.read',
    'reports.export',
    'moderation.read',
    'moderation.assign',
    'moderation.decide',
    'moderation.restore',
    'blog.read',
    'blog.create',
    'blog.update',
    'blog.publish',
    'blog.delete',
    'activity.read',
  ]),
};

export const PROVIDER_ROLES = new Set([
  'seller',
  'pet_lister',
  'shelter_operator',
]);

export function isProductionPermission(value: string): value is Permission {
  return PRODUCTION_PERMISSION_SET.has(value);
}

export function intersectWithRoleCeiling(
  role: keyof typeof ROLE_PERMISSION_CEILING,
  grants: readonly string[],
): Permission[] {
  const ceiling = ROLE_PERMISSION_CEILING[role];
  const unique = new Set<Permission>();
  for (const grant of grants) {
    if (isProductionPermission(grant) && ceiling.has(grant)) {
      unique.add(grant);
    }
  }
  return [...unique].sort();
}
