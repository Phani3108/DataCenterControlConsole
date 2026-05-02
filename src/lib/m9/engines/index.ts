import damacFacilitiesJson from "@/data/damac-facilities.json";
import type { DAMACFacility } from "@/lib/shared/types";
import type { CapacityAnswer, M9Input } from "../types";
import { extractIntent } from "./intent";
import { computeFacilityFit } from "./facilityFit";
import { constructionEstimate } from "./construction";
import { buildPricingQuote } from "./pricing";

function loadFacilities(): DAMACFacility[] {
  return (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
}

export function runCapacityCopilot(input: M9Input): CapacityAnswer {
  const intent = extractIntent(input);
  const facilities = loadFacilities();

  const facilityFits = facilities
    .map((f) => computeFacilityFit(f, input, intent))
    .sort((a, b) => b.fitScore - a.fitScore);

  // Recommended facilities: top-3 fit scores that meet constraints.
  const recommended = facilityFits.filter((f) => f.meetsConstraints).slice(0, 3);

  // Construction estimate uses the top-recommended facility's region; falls
  // back to the highest-scoring facility if no recommendation passed.
  const recRegionFacility = recommended[0]?.facility ?? facilityFits[0]?.facility;
  const construction = recRegionFacility
    ? constructionEstimate(recRegionFacility)
    : { permittingMonthsP50: 0, permittingMonthsP90: 0, constructionMonthsP50: 0, constructionMonthsP90: 0, totalMonthsP50: 0, cite_ids: [] };

  // Build pricing for top 3 candidates.
  const pricing = (recommended.length > 0 ? recommended : facilityFits.slice(0, 3))
    .map((f) => buildPricingQuote(f.facility));

  // Plain-English summary the agent can ground on.
  const groundedSummary = buildSummary(input, intent, facilityFits, recommended, construction, pricing);

  const blockingFlags: string[] = [];
  if (intent.confidence < 0.5) blockingFlags.push("low-intent-confidence");
  if (recommended.length === 0) blockingFlags.push("no-fitting-facility");

  return {
    question: input.question,
    intent,
    facilityFits,
    recommendedFacilityIds: recommended.map((r) => r.facility.id),
    construction,
    pricing,
    groundedSummary,
    blockingFlags,
    generatedAt: new Date().toISOString(),
    cite_ids: [
      "damac-press-2025-jun",
      "synergy-rsch-build-cycles-2025",
      "linaro-construction-benchmark-2025",
      "dcd-regulatory-tracker",
      "jll-dc-investment-h2-2025",
      "cbre-dc-trends-h2-2025",
      "uptime-tier-standard",
    ],
  };
}

function buildSummary(
  input: M9Input,
  intent: ReturnType<typeof extractIntent>,
  facilityFits: ReturnType<typeof computeFacilityFit>[] | unknown,
  recommended: ReturnType<typeof computeFacilityFit>[] | unknown,
  construction: ReturnType<typeof constructionEstimate>,
  pricing: ReturnType<typeof buildPricingQuote>[] | unknown,
): string {
  const lines = [
    `Customer question: "${input.question}"`,
    `Intent: ${intent.rationale} (conf ${(intent.confidence * 100).toFixed(0)}%)`,
    "",
  ];
  const recArr = recommended as ReturnType<typeof computeFacilityFit>[];
  const fitArr = facilityFits as ReturnType<typeof computeFacilityFit>[];
  const priceArr = pricing as ReturnType<typeof buildPricingQuote>[];

  if (recArr.length > 0) {
    lines.push("Top recommended facilities:");
    for (const r of recArr) {
      lines.push(
        `  · ${r.facility.name} (${r.facility.city}) — fit ${r.fitScore}, ` +
        `available ${r.availableMW} MW, ready in ${r.monthsToReady} mo, status ${r.facility.status}`,
      );
    }
  } else {
    lines.push("No facility met all constraints. Best near-fits:");
    for (const r of fitArr.slice(0, 3)) {
      lines.push(
        `  · ${r.facility.name} (${r.facility.city}) — fit ${r.fitScore}, blocking: ${r.blockingReasons.join("; ") || "none"}`,
      );
    }
  }

  lines.push("");
  lines.push(`Construction baseline: P50 ${construction.totalMonthsP50} mo total (perm ${construction.permittingMonthsP50}, build ${construction.constructionMonthsP50}, ramp 2).`);

  if (priceArr.length > 0) {
    lines.push("");
    lines.push("Pricing references:");
    for (const p of priceArr) {
      lines.push(`  · ${p.facilityId}: $${p.pricePerMWMonthUSD.toLocaleString()}/MW·month all-in · 5-yr ≈ $${(p.fiveYearContractUSD / 1_000_000).toFixed(2)}M`);
    }
  }
  return lines.join("\n");
}

export { extractIntent, computeFacilityFit, constructionEstimate, buildPricingQuote };
