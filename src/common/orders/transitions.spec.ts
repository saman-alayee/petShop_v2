import { canTransition } from './transitions';

describe('canTransition', () => {
  it('allows pending → confirmed / cancelled', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true);
    expect(canTransition('pending', 'cancelled')).toBe(true);
  });

  it('allows confirmed → shipped / cancelled', () => {
    expect(canTransition('confirmed', 'shipped')).toBe(true);
    expect(canTransition('confirmed', 'cancelled')).toBe(true);
  });

  it('allows shipped → completed → refunded', () => {
    expect(canTransition('shipped', 'completed')).toBe(true);
    expect(canTransition('completed', 'refunded')).toBe(true);
  });

  it('blocks invalid jumps', () => {
    expect(canTransition('pending', 'shipped')).toBe(false);
    expect(canTransition('shipped', 'cancelled')).toBe(false);
    expect(canTransition('refunded', 'completed')).toBe(false);
  });
});
