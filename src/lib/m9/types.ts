/**
 * M9 · Tenant Capacity Copilot — types.
 *
 * Natural-language Q&A: "Can I add 2 MW in Riyadh by Q3?" Combines
 * facility capacity, construction-cycle benchmarks, sovereignty
 * eligibility, and pricing into a structured answer.
 *
 * Pattern reference: Cox Automotive multi-agent ops on AWS Bedrock
 * (cost estimates from 8–48 hours → 30 minutes).
 */
import type { DAMACFacility } from "@/lib/shared/types";

export interface M9Input {
  /** The customer's natural-language question. */
  question: string;
  /** Optional structured constraints. The intent extractor backfills these. */
  constraints?: {
    targetMW?: number;
    region?: "ME" | "EU" | "APAC" | "US" | "AFRICA";
    countries?: string[];
    deadline?: string;                 // ISO yyyy-mm-dd
    workloadShape?: "training" | "inference" | "mixed";
    requiresDLC?: boolean;
    sovereignty?: "data-resident" | "general";
    priceMaxUSDPerMWhMo?: number;
  };
}

export interface IntentExtraction {
  /** Best-guess MW figure from the question. */
  inferredTargetMW?: number;
  /** Best-guess region. */
  inferredRegion?: "ME" | "EU" | "APAC" | "US" | "AFRICA";
  /** Best-guess deadline ISO date. */
  inferredDeadline?: string;
  /** Best-guess country set (ISO codes). */
  inferredCountries?: string[];
  /** Confidence on the extraction. */
  confidence: number;
  rationale: string;
}

export interface FacilityFit {
  facility: DAMACFacility;
  /** MW available within the deadline window. */
  availableMW: number;
  /** Time-to-readiness in months (0 = available now). */
  monthsToReady: number;
  /** Boolean — fits the workload geo / sovereignty constraints. */
  meetsConstraints: boolean;
  /** Composite fit score 0..100. */
  fitScore: number;
  blockingReasons: string[];
  cite_ids: string[];
}

export interface ConstructionEstimate {
  /** Months to break ground given the candidate site. */
  permittingMonthsP50: number;
  permittingMonthsP90: number;
  constructionMonthsP50: number;
  constructionMonthsP90: number;
  /** Total months P50, including ramp-up. */
  totalMonthsP50: number;
  /** Source citations for the numbers above. */
  cite_ids: string[];
}

export interface PricingQuote {
  facilityId: string;
  /** Per-MW per-month USD all-in (rack + utilities + service). */
  pricePerMWMonthUSD: number;
  /** First-year forecast at 60% utilization. */
  year1USD: number;
  /** Five-year contract value at 75% blended utilization. */
  fiveYearContractUSD: number;
  /** Notes on what's included vs. pass-through. */
  inclusions: string[];
  cite_ids: string[];
}

export interface CapacityAnswer {
  question: string;
  intent: IntentExtraction;
  facilityFits: FacilityFit[];
  recommendedFacilityIds: string[];
  construction: ConstructionEstimate;
  pricing: PricingQuote[];
  /** Plain-English summary the agent can ground on. */
  groundedSummary: string;
  blockingFlags: string[];
  generatedAt: string;
  cite_ids: string[];
}
