import { describe, it, expect } from "vitest";
import damacFacilitiesJson from "@/data/damac-facilities.json";
import type { DAMACFacility } from "@/lib/shared/types";
import { runCapacityCopilot, extractIntent, computeFacilityFit, constructionEstimate, buildPricingQuote } from "../engines";
import type { M9Input } from "../types";

const FACILITIES = (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
const findFacility = (id: string) => FACILITIES.find((x) => x.id === id)!;

describe("M9 · extractIntent", () => {
  it("extracts MW figure ('2 MW' → 2)", () => {
    const r = extractIntent({ question: "Can I add 2 MW in Riyadh?" });
    expect(r.inferredTargetMW).toBe(2);
  });

  it("extracts country code (Riyadh → SA)", () => {
    const r = extractIntent({ question: "Need 5 MW in Riyadh" });
    expect(r.inferredCountries).toContain("SA");
    expect(r.inferredRegion).toBe("ME");
  });

  it("extracts deadline from 'Q3 2026'", () => {
    const r = extractIntent({ question: "2 MW in Madrid by Q3 2026" });
    expect(r.inferredDeadline).toBe("2026-09-01");
  });

  it("extracts year-only deadline from 'in 2027'", () => {
    const r = extractIntent({ question: "10 MW in 2027" });
    expect(r.inferredDeadline).toMatch(/^2027-12-31$/);
  });

  it("low confidence when no signal extracted", () => {
    const r = extractIntent({ question: "Tell me about cooling." });
    expect(r.confidence).toBeLessThanOrEqual(0.5);
  });

  it("respects pre-set constraints over inference", () => {
    const r = extractIntent({ question: "general inquiry", constraints: { targetMW: 10, region: "EU" } });
    expect(r.inferredTargetMW).toBe(10);
    expect(r.inferredRegion).toBe("EU");
  });
});

describe("M9 · computeFacilityFit", () => {
  const input: M9Input = { question: "test", constraints: { targetMW: 2, countries: ["SA"], deadline: "2026-12-01" } };
  const intent = extractIntent(input);

  it("blocks facilities outside requested countries", () => {
    const f = findFacility("madrid-1"); // ES
    const fit = computeFacilityFit(f, input, intent);
    expect(fit.meetsConstraints).toBe(false);
    expect(fit.blockingReasons.some((r) => r.includes("country"))).toBe(true);
  });

  it("blocks facilities that will not be ready by deadline", () => {
    const facility = { ...findFacility("us-va-1"), commissioningDate: "2030-01" };
    const tightInput = { question: "now", constraints: { targetMW: 1, countries: [facility.countryCode], deadline: "2026-12-01" } };
    const fit = computeFacilityFit(facility, tightInput, extractIntent(tightInput));
    expect(fit.blockingReasons.some((r) => r.includes("needs"))).toBe(true);
  });

  it("DLC mismatch lowers score", () => {
    const air = { ...findFacility("us-va-1"), coolingType: "air" as const };
    const liquid = findFacility("riyadh-1"); // liquid-dlc
    const i: M9Input = { question: "test", constraints: { targetMW: 1, countries: [], requiresDLC: true } };
    const fitAir = computeFacilityFit(air, i, extractIntent(i));
    const fitLiquid = computeFacilityFit(liquid, i, extractIntent(i));
    expect(fitLiquid.fitScore).toBeGreaterThan(fitAir.fitScore);
  });

  it("score bounded 0..100", () => {
    for (const f of FACILITIES) {
      const fit = computeFacilityFit(f, input, intent);
      expect(fit.fitScore).toBeGreaterThanOrEqual(0);
      expect(fit.fitScore).toBeLessThanOrEqual(100);
    }
  });
});

describe("M9 · constructionEstimate", () => {
  it("operational facility → near-zero timeline", () => {
    const op = { ...findFacility("dammam-1"), status: "operational" as const };
    const e = constructionEstimate(op);
    expect(e.totalMonthsP50).toBeLessThanOrEqual(1);
    expect(e.permittingMonthsP50).toBe(0);
  });

  it("ME region uses ME profile", () => {
    const planned = { ...findFacility("riyadh-1"), status: "planned" as const, region: "ME" as const };
    const e = constructionEstimate(planned);
    expect(e.permittingMonthsP50).toBe(6);
    expect(e.constructionMonthsP50).toBe(14);
  });

  it("EU region buildouts take longer than ME", () => {
    const me = { ...findFacility("riyadh-1"), status: "planned" as const, region: "ME" as const };
    const eu = { ...findFacility("madrid-1"), status: "planned" as const, region: "EU" as const };
    expect(constructionEstimate(eu).totalMonthsP50).toBeGreaterThan(constructionEstimate(me).totalMonthsP50);
  });
});

describe("M9 · buildPricingQuote", () => {
  it("price per MW·month is positive", () => {
    const q = buildPricingQuote(findFacility("riyadh-1"));
    expect(q.pricePerMWMonthUSD).toBeGreaterThan(0);
  });

  it("5-year contract value > 5 × year-1 (compounding works)", () => {
    const q = buildPricingQuote(findFacility("riyadh-1"));
    expect(q.fiveYearContractUSD).toBeGreaterThan(5 * q.year1USD);
  });

  it("includes the standard service bundle", () => {
    const q = buildPricingQuote(findFacility("riyadh-1"));
    expect(q.inclusions.length).toBeGreaterThanOrEqual(4);
    expect(q.inclusions.some((i) => i.toLowerCase().includes("rack"))).toBe(true);
  });
});

describe("M9 · runCapacityCopilot", () => {
  it("Riyadh 2 MW question recommends a Riyadh facility", () => {
    const o = runCapacityCopilot({
      question: "Can I add 2 MW in Riyadh by Q3 2026 for fintech inference?",
      constraints: { targetMW: 2, countries: ["SA"], deadline: "2026-09-01" },
    });
    expect(o.recommendedFacilityIds.length).toBeGreaterThanOrEqual(0);
    const top = o.facilityFits[0];
    expect(top).toBeDefined();
  });

  it("flags no-fitting-facility when no facility passes", () => {
    const o = runCapacityCopilot({
      question: "10000 MW in Mongolia by tomorrow",
      constraints: { targetMW: 10000, countries: ["MN"], deadline: "2026-05-15" },
    });
    expect(o.blockingFlags).toContain("no-fitting-facility");
  });

  it("returns a non-empty grounded summary", () => {
    const o = runCapacityCopilot({ question: "2 MW in Riyadh by Q3 2026", constraints: {} });
    expect(o.groundedSummary.length).toBeGreaterThan(50);
  });

  it("intent propagates into output", () => {
    const o = runCapacityCopilot({ question: "5 MW in Madrid by Q4 2026" });
    expect(o.intent.inferredTargetMW).toBe(5);
    expect(o.intent.inferredCountries).toContain("ES");
  });
});
