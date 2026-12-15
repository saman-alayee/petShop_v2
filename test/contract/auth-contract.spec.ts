import {
  AUTH_OPERATIONS,
  FORBIDDEN_PERMISSIONS,
  PERMISSION_ENUM,
  ROLE_ENUM,
  SESSION_STATUS_ENUM,
} from './auth-contract';
import { PRODUCTION_PERMISSIONS } from '../../src/common/permissions/catalog';

describe('auth contract fixture', () => {
  it('keeps phone sign-up separate from both sign-in methods', () => {
    const paths = AUTH_OPERATIONS.map((operation) => operation.path);
    expect(
      paths.filter((path) => path.startsWith('/auth/phone/sign-up/')),
    ).toEqual(['/auth/phone/sign-up/request', '/auth/phone/sign-up/verify']);
    expect(
      paths.filter((path) => path.startsWith('/auth/phone/sign-in/')),
    ).toEqual([
      '/auth/phone/sign-in/password',
      '/auth/phone/sign-in/request',
      '/auth/phone/sign-in/verify',
    ]);
  });

  it('matches production permission catalog (no demo.reset)', () => {
    expect([...PERMISSION_ENUM].sort()).toEqual(
      [...PRODUCTION_PERMISSIONS].sort(),
    );
    expect(PERMISSION_ENUM).toHaveLength(39);
    for (const banned of FORBIDDEN_PERMISSIONS) {
      expect(PERMISSION_ENUM).not.toContain(banned);
      expect(PRODUCTION_PERMISSIONS).not.toContain(banned);
    }
  });

  it('defines canonical role and session status enums', () => {
    expect(ROLE_ENUM).toEqual([
      'customer',
      'seller',
      'pet_lister',
      'shelter_operator',
      'admin',
    ]);
    expect(SESSION_STATUS_ENUM).toEqual(['active', 'suspended']);
  });
});
