import type { GallonsPerDay, GallonsPerHour, Plant, Emitter, Zone, ZoneResult } from "./types.js";

/** Options for zone calculation. */
export interface ZoneCalculatorOptions {
  /** Operating hours per day available for irrigation (default: 24). */
  readonly operatingHoursPerDay?: number;
  /** Emitter efficiency factor (0-1, default: 0.9). */
  readonly emitterEfficiency?: number;
  /** Minimum runtime in minutes (default: 1). */
  readonly minimumRuntimeMinutes?: number;
}

/** Result of a single zone calculation. */
export interface ZoneCalculationResult {
  /** Total number of emitters required for the zone. */
  readonly totalEmitters: number;
  /** Total flow rate for the zone in gallons per hour. */
  readonly totalFlowRateGPH: number;
  /** Required irrigation runtime in minutes per day to meet plant water needs. */
  readonly runtimeMinutes: number;
  /** Total daily water requirement in gallons. */
  readonly dailyWaterGallons: number;
}

/** Results for multiple zone calculations. */
export interface MultipleZoneResults {
  /** Map of zone ID to calculation result. */
  readonly byZoneId: Readonly<Record<string, ZoneCalculationResult>>;
  /** Total flow rate across all zones in gallons per hour. */
  readonly totalFlowRateGPH: number;
  /** Total daily water requirement across all zones in gallons. */
  readonly totalDailyWaterGallons: number;
}

/** Error thrown when zone calculation fails. */
export class ZoneCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ZoneCalculationError";
  }
}

/** Default emitter efficiency factor (accounts for distribution uniformity). */
const DEFAULT_EMITTER_EFFICIENCY = 0.9;

/** Default operating hours per day. */
const DEFAULT_OPERATING_HOURS_PER_DAY = 24;

/** Minimum runtime in minutes. */
const DEFAULT_MINIMUM_RUNTIME_MINUTES = 1;

/** Minutes per hour constant. */
const MINUTES_PER_HOUR = 60;

/**
 * Calculate the number of emitters required for a single plant.
 * @param plant - Plant requiring irrigation
 * @param emitter - Emitter type to use
 * @param emitterEfficiency - Efficiency factor (0-1)
 * @returns Number of emitters needed for this plant (rounded up)
 * @throws {ZoneCalculationError} If emitter flow rate is zero or negative
 */
function calculateEmittersPerPlant(
  plant: Plant,
  emitter: Emitter,
  emitterEfficiency: number
): number {
  if (emitter.flowRate <= 0) {
    throw new ZoneCalculationError(
      `Emitter flow rate must be positive, got ${emitter.flowRate} GPH`
    );
  }

  if (emitterEfficiency <= 0 || emitterEfficiency > 1) {
    throw new ZoneCalculationError(
      `Emitter efficiency must be between 0 and 1, got ${emitterEfficiency}`
    );
  }

  // Effective flow rate accounts for efficiency losses
  const effectiveFlowRate = emitter.flowRate * emitterEfficiency;
  
  // Emitters needed = daily water need / (effective flow rate * operating hours)
  // Since we don't know operating hours yet, we'll calculate based on maximum possible
  // This gives us the minimum number of emitters needed
  const emittersNeeded = plant.waterNeed / (effectiveFlowRate * DEFAULT_OPERATING_HOURS_PER_DAY);
  
  // Round up to ensure water needs are met
  return Math.ceil(emittersNeeded);
}

/**
 * Calculate irrigation requirements for a single zone.
 * @param zone - Zone configuration
 * @param options - Calculation options
 * @returns Calculated zone requirements
 * @throws {ZoneCalculationError} If zone has no plants or invalid options
 * @example
 * const zone = {
 *   id: "zone1",
 *   name: "Vegetable Bed",
 *   plants: [
 *     { name: "Tomato", waterNeed: 2 as GallonsPerDay, spacingFt: 3 }
 *   ],
 *   emitter: { model: "1 GPH", flowRate: 1 as GallonsPerHour, spacingFt: 1, pressureRange: [15, 30] as [PSI, PSI] },
 *   pipeDiameter: PipeDiameter.HalfInch,
 *   pipeLengthFt: 50
 * };
 * const result = calculateZone(zone, { emitterEfficiency: 0.9 });
 */
export function calculateZone(
  zone: Zone,
  options: ZoneCalculatorOptions = {}
): ZoneCalculationResult {
  if (zone.plants.length === 0) {
    throw new ZoneCalculationError(`Zone "${zone.name}" has no plants`);
  }

  const emitterEfficiency = options.emitterEfficiency ?? DEFAULT_EMITTER_EFFICIENCY;
  const operatingHoursPerDay = options.operatingHoursPerDay ?? DEFAULT_OPERATING_HOURS_PER_DAY;
  const minimumRuntimeMinutes = options.minimumRuntimeMinutes ?? DEFAULT_MINIMUM_RUNTIME_MINUTES;

  if (operatingHoursPerDay <= 0 || operatingHoursPerDay > 24) {
    throw new ZoneCalculationError(
      `Operating hours must be between 0 and 24, got ${operatingHoursPerDay}`
    );
  }

  if (minimumRuntimeMinutes <= 0) {
    throw new ZoneCalculationError(
      `Minimum runtime must be positive, got ${minimumRuntimeMinutes}`
    );
  }

  // Calculate emitters for each plant and sum
  let totalEmitters = 0;
  let totalDailyWaterGallons = 0;

  for (const plant of zone.plants) {
    if (plant.waterNeed <= 0) {
      throw new ZoneCalculationError(
        `Plant "${plant.name}" has invalid water need: ${plant.waterNeed} gallons per day`
      );
    }

    const plantEmitters = calculateEmittersPerPlant(plant, zone.emitter, emitterEfficiency);
    totalEmitters += plantEmitters;
    totalDailyWaterGallons += plant.waterNeed;
  }

  // Total flow rate = emitters * emitter flow rate
  const totalFlowRateGPH = totalEmitters * zone.emitter.flowRate;

  // Runtime = daily water / flow rate, converted to minutes
  // Apply efficiency factor to account for distribution losses
  const runtimeHours = totalDailyWaterGallons / (totalFlowRateGPH * emitterEfficiency);
  let runtimeMinutes = runtimeHours * MINUTES_PER_HOUR;

  // Apply minimum runtime
  if (runtimeMinutes < minimumRuntimeMinutes) {
    runtimeMinutes = minimumRuntimeMinutes;
  }

  // Cap runtime at available operating hours
  const maxRuntimeMinutes = operatingHoursPerDay * MINUTES_PER_HOUR;
  if (runtimeMinutes > maxRuntimeMinutes) {
    throw new ZoneCalculationError(
      `Required runtime ${runtimeMinutes.toFixed(1)} minutes exceeds available ` +
      `${maxRuntimeMinutes} minutes (${operatingHoursPerDay} hours) for zone "${zone.name}". ` +
      "Consider adding more emitters or increasing operating hours."
    );
  }

  return {
    totalEmitters,
    totalFlowRateGPH,
    runtimeMinutes: Math.ceil(runtimeMinutes),
    dailyWaterGallons: totalDailyWaterGallons,
  } satisfies ZoneCalculationResult;
}

/**
 * Calculate irrigation requirements for multiple zones.
 * @param zones - Array of zone configurations
 * @param options - Calculation options (applied to all zones)
 * @returns Aggregated results for all zones
 * @throws {ZoneCalculationError} If any zone calculation fails
 * @example
 * const zones = [zone1, zone2];
 * const results = calculateMultipleZones(zones, { operatingHoursPerDay: 12 });
 */
export function calculateMultipleZones(
  zones: readonly Zone[],
  options: ZoneCalculatorOptions = {}
): MultipleZoneResults {
  if (zones.length === 0) {
    return {
      byZoneId: {},
      totalFlowRateGPH: 0,
      totalDailyWaterGallons: 0,
    } satisfies MultipleZoneResults;
  }

  const results: Record<string, ZoneCalculationResult> = {};
  let totalFlowRateGPH = 0;
  let totalDailyWaterGallons = 0;

  for (const zone of zones) {
    const zoneResult = calculateZone(zone, options);
    results[zone.id] = zoneResult;
    totalFlowRateGPH += zoneResult.totalFlowRateGPH;
    totalDailyWaterGallons += zoneResult.dailyWaterGallons;
  }

  return {
    byZoneId: results,
    totalFlowRateGPH,
    totalDailyWaterGallons,
  } satisfies MultipleZoneResults;
}

/**
 * Convert a ZoneCalculationResult to a ZoneResult (for compatibility with types.ts).
 * @param zone - Original zone configuration
 * @param calculation - Zone calculation result
 * @param hydraulics - Hydraulic calculation results (optional)
 * @returns ZoneResult compatible with the main types
 */
export function toZoneResult(
  zone: Zone,
  calculation: ZoneCalculationResult,
  hydraulics?: ZoneResult["hydraulics"]
): ZoneResult {
  return {
    emitterCount: calculation.totalEmitters,
    totalFlowRateGph: calculation.totalFlowRateGPH,
    runtimeMinutesPerDay: calculation.runtimeMinutes,
    hydraulics: hydraulics ?? {
      pressureLossPer100Ft: 0 as ZoneResult["hydraulics"]["pressureLossPer100Ft"],
      velocityFps: 0,
      maxRunLengthFt: 0,
      isVelocityExcessive: false,
    },
  } satisfies ZoneResult;
}