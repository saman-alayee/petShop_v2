import { validatePasswordPolicy } from './password';

describe('validatePasswordPolicy', () => {
  it('rejects short passwords', () => {
    expect(validatePasswordPolicy('short', { minLength: 12 })).toEqual([
      { field: 'password', code: 'TOO_SHORT' },
    ]);
  });

  it('rejects common passwords', () => {
    expect(validatePasswordPolicy('password1234', { minLength: 12 })).toEqual(
      expect.arrayContaining([{ field: 'password', code: 'COMMON_PASSWORD' }]),
    );
  });

  it('accepts a strong password', () => {
    expect(
      validatePasswordPolicy('correct-horse-battery-staple', { minLength: 12 }),
    ).toEqual([]);
  });
});
