export type EnergyMetaphor = 'SPOONS' | 'FUEL' | 'RAM' | 'BATTERY' | 'ENERGY';

/**
 * Least Common Multiple of 12 (Spoons), 16 (Fuel/RAM), and 20 (Battery) is 240.
 * Storing task cost in baseUnits (1..240) eliminates cumulative Math.round() drift.
 */
export const DAILY_BASE_CAPACITY = 240;

export interface MetaphorConfig {
  id: EnergyMetaphor;
  label: string;
  unitName: string;
  maxDisplayQuota: 12 | 16 | 20;
  baseUnitsPerDisplayUnit: 20 | 15 | 12;
}

export const METAPHOR_CONFIGS: Record<EnergyMetaphor, MetaphorConfig> = {
  SPOONS: {
    id: 'SPOONS',
    label: 'Spoon Theory',
    unitName: 'Spoons',
    maxDisplayQuota: 12,
    baseUnitsPerDisplayUnit: 20, // 240 / 12 = 20
  },
  FUEL: {
    id: 'FUEL',
    label: 'Focus Fuel',
    unitName: 'Drops',
    maxDisplayQuota: 16,
    baseUnitsPerDisplayUnit: 15, // 240 / 16 = 15
  },
  RAM: {
    id: 'RAM',
    label: 'Mental RAM',
    unitName: 'GB',
    maxDisplayQuota: 16,
    baseUnitsPerDisplayUnit: 15, // 240 / 16 = 15
  },
  BATTERY: {
    id: 'BATTERY',
    label: 'Energy Battery',
    unitName: 'Energy',
    maxDisplayQuota: 20,
    baseUnitsPerDisplayUnit: 12, // 240 / 20 = 12
  },
  ENERGY: {
    id: 'ENERGY',
    label: 'Energy Battery',
    unitName: 'Energy',
    maxDisplayQuota: 20,
    baseUnitsPerDisplayUnit: 12, // 240 / 20 = 12
  },
};

/**
 * Converts a user-selected slider weight (e.g., 3 Spoons) into immutable baseUnits (60).
 * Call this ONCE when a task is created or manually adjusted on the slider.
 */
export function toBaseUnits(
  displayUnits: number,
  metaphor: EnergyMetaphor
): number {
  const config = METAPHOR_CONFIGS[metaphor] || METAPHOR_CONFIGS.SPOONS;
  const clampedDisplay = Math.max(1, Math.min(displayUnits, config.maxDisplayQuota));
  return Math.round(clampedDisplay * config.baseUnitsPerDisplayUnit);
}

/**
 * Converts stored baseUnits (e.g., 120) into the active metaphor's display units
 * (6 Spoons, 8 Fuel/RAM, or 10 Battery).
 * Call this in your UI selectors/components—never overwrite baseUnits on metaphor switch!
 */
export function toDisplayUnits(
  baseUnits: number,
  metaphor: EnergyMetaphor
): number {
  const config = METAPHOR_CONFIGS[metaphor] || METAPHOR_CONFIGS.SPOONS;
  const rawDisplay = baseUnits / config.baseUnitsPerDisplayUnit;
  return Math.max(1, Math.min(config.maxDisplayQuota, Math.round(rawDisplay)));
}

export interface DailyBudgetSummary {
  usedDisplay: number;
  maxDisplay: number;
  remainingDisplay: number;
  /** Clamped 0..100 so CSS width never spills out of the progress track */
  fillPercentageClamped: number;
  /** True when user picked [Add to Today Anyway] beyond 100% capacity */
  isGentleOverdrive: boolean;
  /** Positive count of extra units above quota (never shows a negative number) */
  overdriveDisplayUnits: number;
}

/**
 * Computes zero-guilt capacity bar metrics, supporting Bad Day Mode (50% budget)
 * and Gentle Overdrive when the user chooses [Add to Today Anyway].
 */
export function calculateDailyBudgetSummary(
  activeTaskBaseUnits: number[],
  metaphor: EnergyMetaphor,
  isBadDayModeActive = false
): DailyBudgetSummary {
  const config = METAPHOR_CONFIGS[metaphor] || METAPHOR_CONFIGS.SPOONS;
  const effectiveMaxBase = isBadDayModeActive
    ? DAILY_BASE_CAPACITY / 2
    : DAILY_BASE_CAPACITY;

  const totalUsedBase = activeTaskBaseUnits.reduce((sum, u) => sum + u, 0);

  const maxDisplay = isBadDayModeActive
    ? config.maxDisplayQuota / 2
    : config.maxDisplayQuota;

  const usedDisplay = Math.round(totalUsedBase / config.baseUnitsPerDisplayUnit);
  const rawPercentage = (totalUsedBase / effectiveMaxBase) * 100;

  return {
    usedDisplay,
    maxDisplay,
    remainingDisplay: Math.max(0, maxDisplay - usedDisplay),
    fillPercentageClamped: Math.min(100, Math.max(0, Math.round(rawPercentage))),
    isGentleOverdrive: totalUsedBase > effectiveMaxBase,
    overdriveDisplayUnits: Math.max(0, usedDisplay - maxDisplay),
  };
}
