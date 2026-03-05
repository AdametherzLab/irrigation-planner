import type { EventEmitter } from "events";

/**
 * Plant water requirement in gallons per day.
 * @minimum 0
 * @maximum 100
 */
export type GallonsPerDay = number & { readonly __brand: "GallonsPerDay" };

/**
 * Emitter flow rate in gallons per hour.
 * @minimum 0.1
 * @maximum 10
 */
export type GallonsPerHour = number & { readonly __brand: "GallonsPerHour" };

/**
 * Pressure in pounds per square inch.
 * @minimum 0
 * @maximum 150
 */
export type PSI = number & { readonly __brand: "PSI" };

/**
 * Pipe diameter in inches.
 */
export enum PipeDiameter {
  /** 1/2 inch (0.5") */
  HalfInch = 0.5,
  /** 3/4 inch (0.75") */
  ThreeQuarterInch = 0.75,
  /** 1 inch (1.0") */
  OneInch = 1.0,
  /** 1 1/4 inch (1.25") */
  OneAndQuarterInch = 1.25,
  /** 1 1/2 inch (1.5") */
  OneAndHalfInch = 1.5,
  /** 2 inch (2.0") */
  TwoInch = 2.0,
}

/**
 * A plant species with its daily water requirement.
 */
export interface Plant {
  /** Common name of the plant (e.g., "Tomato", "Lavender"). */
  readonly name: string;
  /** Daily water requirement in gallons per day. */
  readonly waterNeed: GallonsPerDay;
  /** Spacing between plants in feet (center-to-center). */
  readonly spacingFt: number;
}

/**
 * A drip irrigation emitter with specific flow characteristics.
 */
export interface Emitter {
  /** Manufacturer/model identifier. */
  readonly model: string;
  /** Flow rate in gallons per hour at standard pressure. */
  readonly flowRate: GallonsPerHour;
  /** Recommended spacing between emitters along the tubing in feet. */
  readonly spacingFt: number;
  /** Operating pressure range in PSI (min, max). */
  readonly pressureRange: readonly [min: PSI, max: PSI];
}

/**
 * An irrigation zone grouping plants with a specific emitter type.
 */
export interface Zone {
  /** Unique identifier for the zone. */
  readonly id: string;
  /** Descriptive name (e.g., "Vegetable Bed 1", "Front Lawn"). */
  readonly name: string;
  /** List of plants in this zone. */
  readonly plants: readonly Plant[];
  /** Emitter type used for all plants in this zone. */
  readonly emitter: Emitter;
  /** Pipe diameter supplying this zone. */
  readonly pipeDiameter: PipeDiameter;
  /** Total length of the main supply pipe for this zone in feet. */
  readonly pipeLengthFt: number;
}

/**
 * Hydraulic calculation results for a pipe run.
 */
export interface HydraulicResult {
  /** Pressure loss in PSI per 100 feet of pipe. */
  readonly pressureLossPer100Ft: PSI;
  /** Fluid velocity in feet per second. */
  readonly velocityFps: number;
  /** Maximum recommended pipe run length in feet before pressure loss exceeds limits. */
  readonly maxRunLengthFt: number;
  /** Whether the calculated velocity exceeds recommended limits (<= 5 fps). */
  readonly isVelocityExcessive: boolean;
}

/**
 * Zone calculation results including emitter count and total flow.
 */
export interface ZoneResult {
  /** Total number of emitters required for the zone. */
  readonly emitterCount: number;
  /** Total flow rate for the zone in gallons per hour. */
  readonly totalFlowRateGph: number;
  /** Required irrigation runtime in minutes per day to meet plant water needs. */
  readonly runtimeMinutesPerDay: number;
  /** Hydraulic calculation results for the zone's supply pipe. */
  readonly hydraulics: HydraulicResult;
}

/**
 * Timer schedule for automatic irrigation.
 */
export interface TimerSchedule {
  /** Start time as "HH:MM" in 24-hour format (e.g., "06:00"). */
  readonly startTime: string;
  /** Duration in minutes. */
  readonly durationMinutes: number;
  /** Frequency pattern: "daily", "evenDays", "oddDays", "weekly". */
  readonly frequency: "daily" | "evenDays" | "oddDays" | "weekly";
  /** Day of week (0=Sunday) for weekly frequency, ignored otherwise. */
  readonly dayOfWeek?: number;
}

/**
 * Complete irrigation plan with multiple zones and schedules.
 */
export interface IrrigationPlan {
  /** Plan identifier. */
  readonly id: string;
  /** Plan name. */
  readonly name: string;
  /** List of zones in this plan. */
  readonly zones: readonly Zone[];
  /** Calculated results for each zone (parallel array to zones). */
  readonly zoneResults: readonly ZoneResult[];
  /** Timer schedules for automatic irrigation. */
  readonly schedules: readonly TimerSchedule[];
  /** System pressure at source in PSI. */
  readonly sourcePressure: PSI;
}

/**
 * Error thrown when a validation check fails.
 */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/**
 * Event emitter for irrigation plan calculations.
 */
export interface PlanEventEmitter extends EventEmitter {
  on(event: "zoneCalculated", listener: (zoneId: string, result: ZoneResult) => void): this;
  on(event: "hydraulicsCalculated", listener: (zoneId: string, result: HydraulicResult) => void): this;
  on(event: "planCompleted", listener: (plan: IrrigationPlan) => void): this;
  on(event: "error", listener: (error: Error) => void): this;
  emit(event: "zoneCalculated", zoneId: string, result: ZoneResult): boolean;
  emit(event: "hydraulicsCalculated", zoneId: string, result: HydraulicResult): boolean;
  emit(event: "planCompleted", plan: IrrigationPlan): boolean;
  emit(event: "error", error: Error): boolean;
}

/**
 * Configuration for the irrigation planner.
 */
export interface PlannerConfig {
  /** Default pipe diameter to use when not specified. */
  readonly defaultPipeDiameter: PipeDiameter;
  /** Maximum allowable fluid velocity in feet per second. */
  readonly maxVelocityFps: number;
  /** Maximum allowable pressure loss in PSI per 100 feet. */
  readonly maxPressureLossPer100Ft: PSI;
  /** Data directory for saving plans. */
  readonly dataDir: string;
}