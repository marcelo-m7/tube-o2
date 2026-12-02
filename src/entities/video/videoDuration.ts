/** Time budgets are editorial filters over known, positive video lengths. */
export const videoDurations = ['5', '15', '30', '60', 'long'] as const;
export type VideoDuration = typeof videoDurations[number];

export function readVideoDuration(value: unknown): VideoDuration | undefined {
  return videoDurations.find(duration => duration === value);
}

export function durationBounds(duration: VideoDuration): { minExclusive: number; maxInclusive?: number } {
  return duration === 'long' ? { minExclusive: 3600 } : { minExclusive: 0, maxInclusive: Number(duration) * 60 };
}
