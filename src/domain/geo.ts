export interface Fix {
  latitude: number;
  longitude: number;
  /** Estimated horizontal accuracy in metres, when the provider reports it. */
  accuracy: number | null;
  /** Epoch milliseconds. */
  timestamp: number;
}

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMetres(a: Pick<Fix, 'latitude' | 'longitude'>, b: Pick<Fix, 'latitude' | 'longitude'>): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Fixes worse than this are ignored (tunnels, indoor starts). */
export const MAX_ACCURACY_M = 50;
/** 250 km/h. Anything faster between two fixes is a GPS jump, not driving. */
export const MAX_SPEED_MPS = 70;
/** Below this, movement is indistinguishable from GPS jitter while parked. */
export const MIN_STEP_M = 8;

export interface TrackState {
  distanceM: number;
  /** The last fix that was accepted as a real position. */
  anchor: Fix | null;
}

export const EMPTY_TRACK: TrackState = { distanceM: 0, anchor: null };

/**
 * Folds one GPS fix into the running distance. Rejects inaccurate fixes, impossible
 * jumps and parked-car jitter, so a trip that sits at a red light does not grow.
 */
export function addFix(state: TrackState, fix: Fix): TrackState {
  if (fix.accuracy !== null && fix.accuracy > MAX_ACCURACY_M) return state;
  if (!state.anchor) return { distanceM: state.distanceM, anchor: fix };

  const step = haversineMetres(state.anchor, fix);
  const noiseFloor = Math.max(MIN_STEP_M, (fix.accuracy ?? 0) * 0.5);
  if (step < noiseFloor) return state;

  const seconds = (fix.timestamp - state.anchor.timestamp) / 1000;
  if (seconds <= 0) return state;
  if (step / seconds > MAX_SPEED_MPS) {
    // Do not count the jump, but do not move the anchor either: the next sane fix decides.
    return state;
  }
  return { distanceM: state.distanceM + step, anchor: fix };
}
