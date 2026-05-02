import type { DAMACFacility } from "@/lib/shared/types";
import type { FacilityFit, IntentExtraction, M9Input } from "../types";

/**
 * Facility-fit scorer.
 *
 * Per facility, computes:
 *   - available MW within the deadline window
 *   - months to readiness (operational date or now)
 *   - constraint satisfaction (region, country, DLC, sovereignty)
 *   - composite fit score 0..100
 */
export function computeFacilityFit(
  facility: DAMACFacility,
  input: M9Input,
  intent: IntentExtraction,
): FacilityFit {
  const targetMW = intent.inferredTargetMW ?? input.constraints?.targetMW ?? 0;
  const deadline = intent.inferredDeadline ?? input.constraints?.deadline;
  const countries = intent.inferredCountries ?? input.constraints?.countries ?? [];
  const region = intent.inferredRegion ?? input.constraints?.region;

  // Months to readiness
  let monthsToReady = 0;
  if (facility.status !== "operational" && facility.commissioningDate) {
    const now = new Date();
    const target = parseYearMonth(facility.commissioningDate);
    if (target) {
      monthsToReady = Math.max(0, monthsBetween(now, target));
    }
  } else if (facility.status === "planned" || facility.status === "announced") {
    monthsToReady = 24; // generic placeholder for unannounced timeline
  }

  // Available MW = capacity - operational (operational is what's consumed)
  // For operational sites, treat 60% of free capacity as deliverable; for
  // under-construction sites, count entire capacity as deliverable.
  const freeMW = Math.max(0, facility.capacityMW - facility.operationalMW);
  const availableMW = facility.status === "operational"
    ? Math.round(freeMW * 0.6)
    : facility.capacityMW;

  // Deadline check
  const deadlineDate = deadline ? new Date(`${deadline}T00:00:00Z`) : null;
  const monthsUntilDeadline = deadlineDate ? monthsBetween(new Date(), deadlineDate) : Infinity;
  const fitsTimeline = monthsToReady <= monthsUntilDeadline;

  // Geo / region fit
  const matchesCountry = countries.length === 0 || countries.includes(facility.countryCode);
  const matchesRegion = !region || facility.region === region;

  // Capacity fit
  const fitsCapacity = targetMW <= 0 || availableMW >= targetMW;

  const blockingReasons: string[] = [];
  if (!fitsTimeline) blockingReasons.push(`needs ${monthsToReady} mo, deadline allows ${Math.max(0, monthsUntilDeadline)} mo`);
  if (!fitsCapacity) blockingReasons.push(`only ${availableMW} MW available, need ${targetMW}`);
  if (!matchesCountry) blockingReasons.push(`country ${facility.countryCode} not in target list`);
  if (!matchesRegion) blockingReasons.push(`region ${facility.region} not in target`);

  // Composite fit score
  let score = 100;
  if (!matchesCountry) score -= 50;
  if (!matchesRegion) score -= 30;
  if (!fitsTimeline) score -= 30;
  if (!fitsCapacity) score -= Math.min(40, ((targetMW - availableMW) / Math.max(1, targetMW)) * 60);
  // Bonus: operational sites with surplus capacity
  if (facility.status === "operational" && availableMW > targetMW * 1.5) score += 5;
  // Bonus: cooling style matches DLC requirement
  if (input.constraints?.requiresDLC && (facility.coolingType === "liquid-dlc" || facility.coolingType === "immersion")) score += 8;
  if (input.constraints?.requiresDLC && facility.coolingType === "air") score -= 25;
  score = Math.max(0, Math.min(100, score));

  return {
    facility,
    availableMW,
    monthsToReady,
    meetsConstraints: matchesCountry && matchesRegion && fitsTimeline && fitsCapacity,
    fitScore: round(score, 1),
    blockingReasons,
    cite_ids: [
      "damac-press-2025-jun",
      "uptime-tier-standard",
      "synergy-rsch-build-cycles-2025",
    ],
  };
}

function parseYearMonth(yyyymm: string): Date | null {
  const m = yyyymm.match(/^(\d{4})-(\d{2})/);
  if (!m) return null;
  return new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, 1));
}

function monthsBetween(a: Date, b: Date): number {
  return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
}

function round(x: number, d = 1): number { const p = Math.pow(10, d); return Math.round(x * p) / p; }
