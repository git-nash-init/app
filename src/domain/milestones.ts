const STEPS = [25, 50, 100, 250, 500, 1000, 1500, 2500, 5000, 7500, 10000];

/** The next distance marker ahead of `distance`, and how far along the way to it that is (0 to 1). */
export function nextMilestone(distance: number): { target: number; progress: number } {
  const target = STEPS.find((step) => distance < step) ?? (Math.floor(distance / 5000) + 1) * 5000;
  return { target, progress: Math.max(0, Math.min(1, distance / target)) };
}
