import { addFix, EMPTY_TRACK, haversineMetres, type Fix } from '@/domain/geo';

const fix = (latitude: number, longitude: number, seconds: number, accuracy: number | null = 5): Fix => ({
  latitude,
  longitude,
  accuracy,
  timestamp: seconds * 1000,
});

describe('haversineMetres', () => {
  it('matches a known distance (London to Paris ≈ 343.5 km)', () => {
    const km = haversineMetres({ latitude: 51.5074, longitude: -0.1278 }, { latitude: 48.8566, longitude: 2.3522 }) / 1000;
    expect(km).toBeGreaterThan(343);
    expect(km).toBeLessThan(344.5);
  });
});

describe('addFix', () => {
  // 0.001° of latitude ≈ 111.2 m
  it('accumulates distance along a drive', () => {
    let state = EMPTY_TRACK;
    for (let i = 0; i <= 10; i++) state = addFix(state, fix(40 + i * 0.001, -75, i * 10));
    expect(state.distanceM).toBeGreaterThan(1105);
    expect(state.distanceM).toBeLessThan(1120);
  });

  it('ignores jitter while parked', () => {
    let state = addFix(EMPTY_TRACK, fix(40, -75, 0));
    for (let i = 1; i <= 20; i++) state = addFix(state, fix(40 + (i % 2) * 0.00003, -75, i * 5));
    expect(state.distanceM).toBe(0);
  });

  it('ignores inaccurate fixes', () => {
    let state = addFix(EMPTY_TRACK, fix(40, -75, 0));
    state = addFix(state, fix(40.01, -75, 60, 120));
    expect(state.distanceM).toBe(0);
  });

  it('ignores impossible jumps and recovers on the next sane fix', () => {
    let state = addFix(EMPTY_TRACK, fix(40, -75, 0));
    state = addFix(state, fix(41, -75, 5)); // 111 km in 5 s
    expect(state.distanceM).toBe(0);
    state = addFix(state, fix(40.001, -75, 10));
    expect(state.distanceM).toBeGreaterThan(100);
    expect(state.distanceM).toBeLessThan(120);
  });

  it('does not start counting until the first accurate fix', () => {
    let state = addFix(EMPTY_TRACK, fix(40, -75, 0, 200));
    expect(state.anchor).toBeNull();
    state = addFix(state, fix(40.001, -75, 10));
    expect(state.anchor).not.toBeNull();
    expect(state.distanceM).toBe(0);
  });
});
