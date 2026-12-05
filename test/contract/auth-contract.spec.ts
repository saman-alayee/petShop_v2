import {
  AUTH_OPERATIONS,
  FORBIDDEN_PERMISSIONS,
  PERMISSION_ENUM,
  ROLE_ENUM,
  SESSION_STATUS_ENUM,
} from './auth-contract';
import { PRODUCTION_PERMISSIONS } from '../../src/common/permissions/catalog';

describe('auth contract fixture', () => {
  it('covers exactly 11 auth operations', () => {
    expect(AUTH_OPERATIONS).toHaveLength(11);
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
