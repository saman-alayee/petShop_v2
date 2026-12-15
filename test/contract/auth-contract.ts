/** Backend authentication operations and access-control enums. */

export const AUTH_OPERATIONS = [
  {
    method: 'post',
    path: '/auth/phone/sign-up/request',
    statuses: [202, 409, 422, 429, 503],
  },
  {
    method: 'post',
    path: '/auth/phone/sign-up/verify',
    statuses: [201, 401, 409, 422, 429],
  },
  {
    method: 'post',
    path: '/auth/phone/sign-in/password',
    statuses: [200, 401, 403, 422, 429],
  },
  {
    method: 'post',
    path: '/auth/phone/sign-in/request',
    statuses: [202, 422, 429, 503],
  },
  {
    method: 'post',
    path: '/auth/phone/sign-in/verify',
    statuses: [200, 401, 403, 422, 429],
  },
  {
    method: 'post',
    path: '/auth/phone/link/request',
    statuses: [202, 401, 403, 409, 422, 429, 503],
  },
  {
    method: 'post',
    path: '/auth/phone/link/verify',
    statuses: [200, 401, 403, 409, 422, 429],
  },
  {
    method: 'post',
    path: '/auth/sign-in',
    statuses: [200, 401, 403, 422, 429, 500],
  },
  { method: 'post', path: '/auth/sign-out', statuses: [204, 401, 500] },
  { method: 'post', path: '/auth/recovery', statuses: [202, 422, 429] },
  { method: 'post', path: '/auth/reset', statuses: [200, 401, 422, 429] },
  { method: 'post', path: '/auth/verify', statuses: [200, 401, 429] },
  { method: 'post', path: '/auth/verify/resend', statuses: [202, 422, 429] },
  {
    method: 'post',
    path: '/auth/token/refresh',
    statuses: [200, 401, 403, 422, 429, 500],
  },
  { method: 'get', path: '/auth/session', statuses: [200, 401, 403, 500] },
  { method: 'get', path: '/auth/me', statuses: [200, 401, 403, 500] },
  { method: 'patch', path: '/auth/me', statuses: [200, 401, 403, 422, 500] },
  { method: 'get', path: '/auth/permissions', statuses: [200, 401, 403, 500] },
] as const;

export const ROLE_ENUM = [
  'customer',
  'seller',
  'pet_lister',
  'shelter_operator',
  'admin',
] as const;

export const SESSION_STATUS_ENUM = ['active', 'suspended'] as const;

export const PERMISSION_ENUM = [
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

export const FORBIDDEN_PERMISSIONS = ['demo.reset'] as const;

export const SIGN_IN_REQUIRED = [
  'userId',
  'role',
  'status',
  'expiresAt',
  'accessToken',
  'accessTokenExpiresAt',
  'refreshToken',
  'refreshTokenExpiresAt',
] as const;

export const PROVIDER_ROLES = [
  'seller',
  'pet_lister',
  'shelter_operator',
] as const;
