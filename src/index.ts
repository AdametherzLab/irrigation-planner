import type {
  GallonsPerDay,
  GallonsPerHour,
  PSI,
  PipeDiameter,
  Plant,
  Emitter,
  Zone,
  HydraulicResult,
  ZoneResult,
  TimerSchedule,
  IrrigationPlan,
  ValidationError,
  PlanEventEmitter,
  PlannerConfig
} from "./types.js";

import type {
  ZoneCalculatorOptions,
  ZoneCalculationResult,
  MultipleZoneResults
} from "./zones.js";

import type {
  HydraulicInput,
  PipeSizingOptions
} from "./hydraulics.js";

export type {
  GallonsPerDay,
  GallonsPerHour,
  PSI,
  PipeDiameter,
  Plant,
  Emitter,
  Zone,
  HydraulicResult,
  ZoneResult,
  TimerSchedule,
  IrrigationPlan,
  ValidationError,
  PlanEventEmitter,
  PlannerConfig,
  ZoneCalculatorOptions,
  ZoneCalculationResult,
  MultipleZoneResults,
  HydraulicInput,
  PipeSizingOptions
};

export { ZoneCalculationError } from "./zones.js";
export { HydraulicError } from "./hydraulics.js";

export {
  calculateZone,
  calculateMultipleZones,
  toZoneResult
} from "./zones.js";

export {
  calculatePressureLoss,
  calculateVelocity,
  selectPipeDiameter,
  calculateMaxRunLength,
  calculateHydraulics
} from "./hydraulics.js";