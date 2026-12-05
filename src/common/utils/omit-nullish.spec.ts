import { escapeCsvCell, omitNullish } from './omit-nullish';

describe('omitNullish', () => {
  it('drops null and undefined', () => {
    expect(omitNullish({ a: 1, b: null, c: undefined, d: 'x' })).toEqual({
      a: 1,
      d: 'x',
    });
  });
});

describe('escapeCsvCell', () => {
  it('escapes formula injection prefixes', () => {
    expect(escapeCsvCell('=1+1')).toBe("'=1+1");
    expect(escapeCsvCell('+cmd')).toBe("'+cmd");
    expect(escapeCsvCell('-1')).toBe("'-1");
    expect(escapeCsvCell('@sum')).toBe("'@sum");
  });

  it('quotes commas', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
  });
});
