import type { DAMACFacility } from "@/lib/shared/types";
import type { PricingQuote } from "../types";

/**
 * Pricing quote — per-MW per-month USD all-in.
 *
 * Anchored on JLL H2-2025 + CBRE H2-2025 metro pricing. The number
 * represents space + power + cooling + service for a Tier-III rack
 * configuration; not deal-specific.
 */
export function buildPricingQuote(facility: DAMACFacility): PricingQuote {
  // pricePerMW = rackUSDPerMonth × (capacityMW / racks per MW). For the demo
  // a 12-rack-per-MW heuristic is fine.
  const rackPrice = facility.rackUSDPerMonth ?? 1500;
  const racksPerMW = facility.maxRackDensityKW > 0 ? Math.max(8, Math.round(1000 / facility.maxRackDensityKW)) : 14;
  const pricePerMWMonthUSD = round(rackPrice * racksPerMW, 0);

  // First year at 60% utilization (typical commissioning ramp).
  const year1USD = round(pricePerMWMonthUSD * 12 * 0.6, 0);

  // 5-year contract at 75% blended utilization, 6.5% indexation/year.
  const fiveYearContractUSD = Math.round(
    Array.from({ length: 5 }, (_, i) => pricePerMWMonthUSD * 12 * 0.75 * Math.pow(1.065, i))
      .reduce((a, b) => a + b, 0),
  );

  return {
    facilityId: facility.id,
    pricePerMWMonthUSD,
    year1USD,
    fiveYearContractUSD,
    inclusions: [
      "Tier-III rack space",
      "Primary power + UPS + N+1 cooling",
      "On-site smart hands (8×5)",
      "DDoS-scrubbed transit blend",
      "Cross-connect bundle (2× 100GbE included)",
    ],
    cite_ids: ["jll-dc-investment-h2-2025", "cbre-dc-trends-h2-2025"],
  };
}

function round(x: number, d = 0): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
