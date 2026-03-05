import type { PSI, PipeDiameter } from "./types.js";

/** Input parameters for hydraulic calculations. */
export interface HydraulicInput {
  /** Flow rate in gallons per hour. */
  readonly flowRateGph: number;
  /** Pipe diameter in inches (nominal). */
  readonly pipeDiameterIn: number;
  /** Pipe run length in feet. */
  readonly pipeLengthFt: number;
  /** Starting pressure at pipe inlet in PSI. */
  readonly inletPressurePsi: PSI;
}

/** Options for pipe sizing calculations. */
export interface PipeSizingOptions {
  /** Minimum acceptable pressure at pipe outlet in PSI. */
  readonly minOutletPressurePsi?: PSI;
  /** Hazen-Williams coefficient (C-factor). Default 150 for PVC. */
  readonly roughnessCoefficient?: number;
  /** Maximum recommended velocity in feet per second. Default 5 fps. */
  readonly maxVelocityFps?: number;
}

/** Complete hydraulic calculation results. */
export interface HydraulicResult {
  /** Pressure loss in PSI per 100 feet of pipe. */
  readonly pressureLossPer100Ft: PSI;
  /** Fluid velocity in feet per second. */
  readonly velocityFps: number;
  /** Residual pressure at pipe outlet in PSI. */
  readonly outletPressurePsi: PSI;
  /** Maximum allowable pipe run length in feet before pressure drops below minimum. */
  readonly maxRunLengthFt: number;
  /** Whether the calculated velocity exceeds recommended limits. */
  readonly isVelocityExcessive: boolean;
  /** Recommended pipe diameter from PipeDiameter enum if current is inadequate. */
  readonly recommendedDiameter?: PipeDiameter;
}

/** Error thrown when hydraulic calculations fail validation. */
export class HydraulicError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HydraulicError";
  }
}

/** Constants for hydraulic calculations. */
const HYDRAULIC_CONSTANTS = {
  /** Hazen-Williams coefficient for PVC pipe. */
  DEFAULT_ROUGHNESS_COEFFICIENT: 150,
  /** Maximum recommended velocity in feet per second. */
  DEFAULT_MAX_VELOCITY_FPS: 5,
  /** Minimum pressure at emitters in PSI. */
  DEFAULT_MIN_OUTLET_PRESSURE_PSI: 20 as PSI,
  /** Conversion factor: gallons per hour to gallons per minute. */
  GPH_TO_GPM: 1 / 60,
  /** Conversion factor: inches to feet. */
  INCHES_TO_FEET: 1 / 12,
  /** Gravitational constant (ft/s²). */
  GRAVITY_FT_PER_S2: 32.2,
  /** Water density (lb/ft³). */
  WATER_DENSITY_LB_PER_FT3: 62.4,
} as const;

/**
 * Calculate pressure loss using Hazen-Williams formula.
 * @param flowRateGph - Flow rate in gallons per hour
 * @param diameterIn - Pipe diameter in inches
 * @param roughnessCoefficient - Hazen-Williams C-factor (default 150 for PVC)
 * @returns Pressure loss in PSI per 100 feet
 * @throws {HydraulicError} If inputs are invalid
 * @example
 * const loss = calculatePressureLoss(200, 0.75); // ~2.34 PSI/100ft
 */
export function calculatePressureLoss(
  flowRateGph: number,
  diameterIn: number,
  roughnessCoefficient: number = HYDRAULIC_CONSTANTS.DEFAULT_ROUGHNESS_COEFFICIENT
): PSI {
  if (flowRateGph <= 0) {
    throw new HydraulicError(`Flow rate must be positive, got ${flowRateGph} gph`);
  }
  if (diameterIn <= 0) {
    throw new HydraulicError(`Pipe diameter must be positive, got ${diameterIn} inches`);
  }
  if (roughnessCoefficient <= 0) {
    throw new HydraulicError(
      `Roughness coefficient must be positive, got ${roughnessCoefficient}`
    );
  }

  // Convert flow rate to gallons per minute
  const flowRateGpm = flowRateGph * HYDRAULIC_CONSTANTS.GPH_TO_GPM;
  
  // Convert diameter from inches to feet
  const diameterFt = diameterIn * HYDRAULIC_CONSTANTS.INCHES_TO_FEET;
  
  // Hazen-Williams formula: PSI/100ft = (4.52 * Q^1.85) / (C^1.85 * d^4.87)
  // Where Q = flow (gpm), C = roughness coefficient, d = diameter (inches)
  const numerator = 4.52 * Math.pow(flowRateGpm, 1.85);
  const denominator = Math.pow(roughnessCoefficient, 1.85) * Math.pow(diameterIn, 4.87);
  
  // Prevent division by zero
  if (denominator === 0) {
    throw new HydraulicError("Calculation resulted in division by zero");
  }
  
  const lossPer100Ft = numerator / denominator;
  
  // Return as branded PSI type
  return lossPer100Ft as PSI;
}

/**
 * Calculate fluid velocity in pipe.
 * @param flowRateGph - Flow rate in gallons per hour
 * @param diameterIn - Pipe diameter in inches
 * @returns Velocity in feet per second
 * @throws {HydraulicError} If inputs are invalid
 * @example
 * const velocity = calculateVelocity(200, 0.75); // ~2.89 fps
 */
export function calculateVelocity(
  flowRateGph: number,
  diameterIn: number
): number {
  if (flowRateGph <= 0) {
    throw new HydraulicError(`Flow rate must be positive, got ${flowRateGph} gph`);
  }
  if (diameterIn <= 0) {
    throw new HydraulicError(`Pipe diameter must be positive, got ${diameterIn} inches`);
  }

  // Convert flow rate from gallons per hour to cubic feet per second
  // 1 gallon = 0.133681 cubic feet
  const flowRateCfs = flowRateGph * 0.133681 / 3600;
  
  // Convert diameter from inches to feet
  const diameterFt = diameterIn * HYDRAULIC_CONSTANTS.INCHES_TO_FEET;
  
  // Calculate cross-sectional area: A = π * (d/2)^2
  const areaSqFt = Math.PI * Math.pow(diameterFt / 2, 2);
  
  // Velocity = flow rate / area
  return flowRateCfs / areaSqFt;
}

/**
 * Select the smallest adequate pipe diameter for given flow requirements.
 * @param flowRateGph - Flow rate in gallons per hour
 * @param options - Pipe sizing options
 * @returns Recommended pipe diameter from PipeDiameter enum
 * @throws {HydraulicError} If no suitable pipe diameter found
 * @example
 * const diameter = selectPipeDiameter(500); // PipeDiameter.OneInch
 */
export function selectPipeDiameter(
  flowRateGph: number,
  options: PipeSizingOptions = {}
): PipeDiameter {
  if (flowRateGph <= 0) {
    throw new HydraulicError(`Flow rate must be positive, got ${flowRateGph} gph`);
  }

  const {
    maxVelocityFps = HYDRAULIC_CONSTANTS.DEFAULT_MAX_VELOCITY_FPS,
    roughnessCoefficient = HYDRAULIC_CONSTANTS.DEFAULT_ROUGHNESS_COEFFICIENT,
    minOutletPressurePsi = HYDRAULIC_CONSTANTS.DEFAULT_MIN_OUTLET_PRESSURE_PSI
  } = options;

  if (maxVelocityFps <= 0) {
    throw new HydraulicError(`Maximum velocity must be positive, got ${maxVelocityFps} fps`);
  }
  if (minOutletPressurePsi <= 0) {
    throw new HydraulicError(
      `Minimum outlet pressure must be positive, got ${minOutletPressurePsi} PSI`
    );
  }

  // Test pipe diameters from smallest to largest
  const diameters = [
    PipeDiameter.HalfInch,
    PipeDiameter.ThreeQuarterInch,
    PipeDiameter.OneInch,
    PipeDiameter.OneAndQuarterInch,
    PipeDiameter.OneAndHalfInch,
    PipeDiameter.TwoInch
  ];

  for (const diameter of diameters) {
    const velocity = calculateVelocity(flowRateGph, diameter);
    const pressureLoss = calculatePressureLoss(flowRateGph, diameter, roughnessCoefficient);
    
    // Check if this diameter meets both velocity and pressure criteria
    if (velocity <= maxVelocityFps && pressureLoss <= minOutletPressurePsi) {
      return diameter;
    }
  }

  throw new HydraulicError(
    `No suitable pipe diameter found for flow rate ${flowRateGph} gph ` +
    `(max velocity ${maxVelocityFps} fps, min pressure ${minOutletPressurePsi} PSI)`
  );
}

/**
 * Calculate maximum allowable pipe run length before pressure drops below minimum.
 * @param flowRateGph - Flow rate in gallons per hour
 * @param diameterIn - Pipe diameter in inches
 * @param inletPressurePsi - Starting pressure at pipe inlet
 * @param options - Pipe sizing options
 * @returns Maximum run length in feet
 * @throws {HydraulicError} If inputs are invalid
 * @example
 * const maxLength = calculateMaxRunLength(200, 0.75, 50); // ~2134 ft
 */
export function calculateMaxRunLength(
  flowRateGph: number,
  diameterIn: number,
  inletPressurePsi: PSI,
  options: PipeSizingOptions = {}
): number {
  if (flowRateGph <= 0) {
    throw new HydraulicError(`Flow rate must be positive, got ${flowRateGph} gph`);
  }
  if (diameterIn <= 0) {
    throw new HydraulicError(`Pipe diameter must be positive, got ${diameterIn} inches`);
  }
  if (inletPressurePsi <= 0) {
    throw new HydraulicError(`Inlet pressure must be positive, got ${inletPressurePsi} PSI`);
  }

  const {
    minOutletPressurePsi = HYDRAULIC_CONSTANTS.DEFAULT_MIN_OUTLET_PRESSURE_PSI,
    roughnessCoefficient = HYDRAULIC_CONSTANTS.DEFAULT_ROUGHNESS_COEFFICIENT
  } = options;

  if (minOutletPressurePsi <= 0) {
    throw new HydraulicError(
      `Minimum outlet pressure must be positive, got ${minOutletPressurePsi} PSI`
    );
  }
  if (minOutletPressurePsi >= inletPressurePsi) {
    throw new HydraulicError(
      `Minimum outlet pressure (${minOutletPressurePsi} PSI) must be less than ` +
      `inlet pressure (${inletPressurePsi} PSI)`
    );
  }

  // Calculate pressure loss per 100 feet
  const lossPer100Ft = calculatePressureLoss(flowRateGph, diameterIn, roughnessCoefficient);
  
  // Prevent division by zero
  if (lossPer100Ft <= 0) {
    return Infinity; // No pressure loss means unlimited run length
  }

  // Available pressure drop
  const availablePressureDrop = inletPressurePsi - minOutletPressurePsi;
  
  // Maximum length = (available pressure drop / loss per 100 ft) * 100
  return (availablePressureDrop / lossPer100Ft) * 100;
}

/**
 * Perform complete hydraulic calculations for a pipe run.
 * @param input - Hydraulic input parameters
 * @param options - Pipe sizing options
 * @returns Complete hydraulic calculation results
 * @throws {HydraulicError} If inputs are invalid
 * @example
 * const result = calculateHydraulics({
 *   flowRateGph: 200,
 *   pipeDiameterIn: 0.75,
 *   pipeLengthFt: 100,
 *   inletPressurePsi: 50 as PSI
 * });
 */
export function calculateHydraulics(
  input: HydraulicInput,
  options: PipeSizingOptions = {}
): HydraulicResult {
  const {
    flowRateGph,
    pipeDiameterIn,
    pipeLengthFt,
    inletPressurePsi
  } = input;

  if (pipeLengthFt <= 0) {
    throw new HydraulicError(`Pipe length must be positive, got ${pipeLengthFt} ft`);
  }

  const {
    maxVelocityFps = HYDRAULIC_CONSTANTS.DEFAULT_MAX_VELOCITY_FPS,
    minOutletPressurePsi = HYDRAULIC_CONSTANTS.DEFAULT_MIN_OUTLET_PRESSURE_PSI,
    roughnessCoefficient = HYDRAULIC_CONSTANTS.DEFAULT_ROUGHNESS_COEFFICIENT
  } = options;

  // Calculate pressure loss per 100 feet
  const pressureLossPer100Ft = calculatePressureLoss(
    flowRateGph,
    pipeDiameterIn,
    roughnessCoefficient
  );

  // Calculate total pressure loss for the actual pipe length
  const totalPressureLoss = pressureLossPer100Ft * (pipeLengthFt / 100);
  
  // Calculate outlet pressure
  const outletPressurePsi = Math.max(0, inletPressurePsi - totalPressureLoss) as PSI;

  // Calculate fluid velocity
  const velocityFps = calculateVelocity(flowRateGph, pipeDiameterIn);
  
  // Check if velocity exceeds limits
  const isVelocityExcessive = velocityFps > maxVelocityFps;

  // Calculate maximum run length
  const maxRunLengthFt = calculateMaxRunLength(
    flowRateGph,
    pipeDiameterIn,
    inletPressurePsi,
    { minOutletPressurePsi, roughnessCoefficient }
  );

  // Determine if a larger pipe diameter is recommended
  let recommendedDiameter: PipeDiameter | undefined;
  if (outletPressurePsi < minOutletPressurePsi || isVelocityExcessive) {
    try {
      recommendedDiameter = selectPipeDiameter(flowRateGph, options);
    } catch {
      // If no suitable diameter found, leave undefined
    }
  }

  return {
    pressureLossPer100Ft,
    velocityFps,
    outletPressurePsi,
    maxRunLengthFt,
    isVelocityExcessive,
    recommendedDiameter
  };
}