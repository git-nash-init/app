/** Deduction for a year's distance: each tier's rate applies only to the distance inside it. */
export function taxed(tiers, distance) {
  let total = 0;
  let from = 0;
  for (const { upTo, rate } of tiers) {
    const to = upTo === null ? distance : Math.min(distance, upTo);
    if (to > from) total += (to - from) * rate;
    from = upTo ?? from;
  }
  return total;
}
