export interface SolarCalculatorInput {
  desiredSystemKwp: number;
  moduleWp: number;
  moduleUnitPrice: number;
  inverterQuantity: number;
  inverterUnitPrice: number;
  structureCostPerModule: number;
  structureFixedCost: number;
  otherMaterialsCost: number;
  laborCostMode: "per_kwp" | "fixed";
  laborCostPerKwp: number;
  fixedLaborCost: number;
  projectCost: number;
  artCost: number;
  homologationCost: number;
  freightCost: number;
  displacementCost: number;
  equipmentRentalCost: number;
  contingencyPercent: number;
  profitMarginPercent: number;
  taxPercent: number;
  commissionPercent: number;
  discountValue: number;
  monthlyProductionPerKwp: number;
}

export interface SolarCalculatorResult {
  moduleCount: number;
  realSystemKwp: number;
  estimatedMonthlyGenerationKwh: number;
  moduleCost: number;
  inverterCost: number;
  structureCost: number;
  materialCost: number;
  laborCost: number;
  costBeforeContingency: number;
  contingencyCost: number;
  directCost: number;
  salePrice: number;
  taxValue: number;
  commissionValue: number;
  finalPrice: number;
  profitValue: number;
}

export function calculateModuleCount(desiredSystemKwp: number, moduleWp: number): number {
  if (moduleWp <= 0) return 0;
  return Math.ceil((desiredSystemKwp * 1000) / moduleWp);
}

export function calculateRealSystemKwp(moduleCount: number, moduleWp: number): number {
  return (moduleCount * moduleWp) / 1000;
}

export function calculateEstimatedMonthlyGeneration(realSystemKwp: number, monthlyProductionPerKwp: number): number {
  return realSystemKwp * monthlyProductionPerKwp;
}

export function calculateModuleCost(moduleCount: number, moduleUnitPrice: number): number {
  return moduleCount * moduleUnitPrice;
}

export function calculateInverterCost(inverterQuantity: number, inverterUnitPrice: number): number {
  return inverterQuantity * inverterUnitPrice;
}

export function calculateStructureCost(moduleCount: number, structureCostPerModule: number, structureFixedCost: number): number {
  return (moduleCount * structureCostPerModule) + structureFixedCost;
}

export function calculateLaborCost(
  mode: "per_kwp" | "fixed",
  realSystemKwp: number,
  laborCostPerKwp: number,
  fixedLaborCost: number
): number {
  return mode === "per_kwp" ? realSystemKwp * laborCostPerKwp : fixedLaborCost;
}

export function calculateSolarBudget(input: SolarCalculatorInput): SolarCalculatorResult {
  const moduleCount = calculateModuleCount(input.desiredSystemKwp, input.moduleWp);
  const realSystemKwp = calculateRealSystemKwp(moduleCount, input.moduleWp);
  const estimatedMonthlyGenerationKwh = calculateEstimatedMonthlyGeneration(realSystemKwp, input.monthlyProductionPerKwp);

  const moduleCost = calculateModuleCost(moduleCount, input.moduleUnitPrice);
  const inverterCost = calculateInverterCost(input.inverterQuantity, input.inverterUnitPrice);
  const structureCost = calculateStructureCost(moduleCount, input.structureCostPerModule, input.structureFixedCost);
  
  // Total material cost includes modules, inverters, structure, and other materials
  const materialCost = moduleCost + inverterCost + structureCost + input.otherMaterialsCost;

  const laborCost = calculateLaborCost(
    input.laborCostMode,
    realSystemKwp,
    input.laborCostPerKwp,
    input.fixedLaborCost
  );

  // Cost before contingency includes materials, labor, project, art, homologation, freight, displacement, and equipment rental
  const costBeforeContingency = 
    materialCost + 
    laborCost + 
    input.projectCost + 
    input.artCost + 
    input.homologationCost + 
    input.freightCost + 
    input.displacementCost + 
    input.equipmentRentalCost;

  const contingencyCost = (costBeforeContingency * input.contingencyPercent) / 100;
  const directCost = costBeforeContingency + contingencyCost;

  // salePrice = directCost / (1 - profitMarginPercent / 100)
  const marginDivisor = 1 - (input.profitMarginPercent / 100);
  const salePrice = marginDivisor > 0 ? directCost / marginDivisor : directCost;

  const taxValue = (salePrice * input.taxPercent) / 100;
  const commissionValue = (salePrice * input.commissionPercent) / 100;

  // finalPrice = salePrice + taxValue + commissionValue - discountValue
  const finalPrice = salePrice + taxValue + commissionValue - input.discountValue;

  // profitValue = finalPrice - directCost - taxValue - commissionValue
  const profitValue = finalPrice - directCost - taxValue - commissionValue;

  return {
    moduleCount,
    realSystemKwp,
    estimatedMonthlyGenerationKwh,
    moduleCost,
    inverterCost,
    structureCost,
    materialCost,
    laborCost,
    costBeforeContingency,
    contingencyCost,
    directCost,
    salePrice,
    taxValue,
    commissionValue,
    finalPrice,
    profitValue,
  };
}
