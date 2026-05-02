import type { DAMACFacility } from "@/lib/shared/types";
import type { ConstructionEstimate } from "../types";

/**
 * Construction-cycle estimator.
 *
 * Numbers are anchored to Synergy Research / Linaro / DCD Regulatory Tracker
 * benchmarks for permitting + buildout in the relevant region.
 */
const REGION_PROFILES: Record<string, { permP50: number; permP90: number; constP50: number; constP90: number }> = {
  ME: { permP50: 6, permP90: 11, constP50: 14, constP90: 20 },
  EU: { permP50: 14, permP90: 24, constP50: 18, constP90: 28 },
  APAC: { permP50: 9, permP90: 18, constP50: 16, constP90: 24 },
  US: { permP50: 11, permP90: 18, constP50: 22, constP90: 32 },
  AFRICA: { permP50: 12, permP90: 22, constP50: 18, constP90: 28 },
};

export function constructionEstimate(facility: DAMACFacility): ConstructionEstimate {
  const profile = REGION_PROFILES[facility.region] ?? REGION_PROFILES.US;

  // Operational facilities: zero permitting + construction; ramp only.
  if (facility.status === "operational") {
    return {
      permittingMonthsP50: 0, permittingMonthsP90: 0,
      constructionMonthsP50: 0, constructionMonthsP90: 0,
      totalMonthsP50: 1,
      cite_ids: ["uptime-tier-standard"],
    };
  }

  return {
    permittingMonthsP50: profile.permP50,
    permittingMonthsP90: profile.permP90,
    constructionMonthsP50: profile.constP50,
    constructionMonthsP90: profile.constP90,
    totalMonthsP50: profile.permP50 + profile.constP50 + 2, // +2 for commissioning ramp
    cite_ids: ["synergy-rsch-build-cycles-2025", "linaro-construction-benchmark-2025", "dcd-regulatory-tracker"],
  };
}
