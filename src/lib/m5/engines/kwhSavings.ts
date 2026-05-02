import type { PUEBreakdown, SavingsForecast } from "../types";

/** Per-region grid average $/MWh and gCO2e/kWh for the dollar+CO2 conversion. */
const REGION_PRICE_USD_PER_MWH: Record<string, number> = {
  ME: 75,
  EU: 110,
  APAC: 95,
  US: 65,
  AFRICA: 90,
};

const REGION_GRID_GCO2E_PER_KWH: Record<string, number> = {
  ME: 580,
  EU: 230,
  APAC: 540,
  US: 360,
  AFRICA: 620,
};

/**
 * Annualized kWh / $ / tCO2e savings from the proposed PUE delta.
 * Assumes 24×7 operation at the modelled IT load.
 */
export function kwhSavings(
  baseline: PUEBreakdown,
  proposed: PUEBreakdown,
  region: string,
): SavingsForecast {
  const baselineMW = baseline.totalFacilityMW;
  const proposedMW = proposed.totalFacilityMW;
  const savedMW = Math.max(0, baselineMW - proposedMW);

  const baselinekWhPerDay = round(baselineMW * 1000 * 24, 0);
  const proposedkWhPerDay = round(proposedMW * 1000 * 24, 0);
  const savedkWhPerDay = round(savedMW * 1000 * 24, 0);
  const savedPct = baselineMW > 0 ? round((savedMW / baselineMW) * 100, 1) : 0;

  const pricePerMWhUSD = REGION_PRICE_USD_PER_MWH[region] ?? 90;
  const annualUSDSaved = round(savedMW * 24 * 365 * pricePerMWhUSD, 0);

  const gridG = REGION_GRID_GCO2E_PER_KWH[region] ?? 500;
  const tCO2eAvoidedPerYear = round((savedkWhPerDay * 365 * gridG) / 1_000_000, 1);

  return {
    baselinekWhPerDay,
    proposedkWhPerDay,
    savedkWhPerDay,
    savedPct,
    annualUSDSaved,
    pricePerMWhUSD,
    tCO2eAvoidedPerYear,
  };
}

function round(x: number, d = 0): number {
  const p = Math.pow(10, d);
  return Math.round(x * p) / p;
}
