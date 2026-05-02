import type { IntentExtraction, M9Input } from "../types";

/**
 * Deterministic intent extraction.
 *
 * The agent runtime can run a Sonnet pass for richer extraction; this
 * engine is the deterministic baseline so the page renders something
 * useful even if the agent isn't invoked yet.
 */
const COUNTRY_CODES_BY_NAME: Record<string, string> = {
  "saudi arabia": "SA", "ksa": "SA", "riyadh": "SA", "jeddah": "SA", "dammam": "SA",
  "uae": "AE", "dubai": "AE", "abu dhabi": "AE",
  "indonesia": "ID", "jakarta": "ID", "batam": "ID",
  "thailand": "TH", "bangkok": "TH",
  "spain": "ES", "madrid": "ES",
  "greece": "GR", "athens": "GR",
  "germany": "DE", "frankfurt": "DE",
  "france": "FR", "paris": "FR",
  "us": "US", "usa": "US", "united states": "US", "virginia": "US", "loudoun": "US", "texas": "US",
  "uk": "GB", "london": "GB",
  "japan": "JP", "tokyo": "JP",
  "singapore": "SG",
  "korea": "KR",
};

const REGION_BY_COUNTRY: Record<string, "ME" | "EU" | "APAC" | "US" | "AFRICA"> = {
  SA: "ME", AE: "ME",
  ID: "APAC", TH: "APAC", JP: "APAC", SG: "APAC", KR: "APAC",
  ES: "EU", GR: "EU", DE: "EU", FR: "EU", GB: "EU",
  US: "US",
};

export function extractIntent(input: M9Input): IntentExtraction {
  const q = input.question.toLowerCase();

  // MW figure: "10 MW", "2 mw", "500 mw" etc.
  let inferredTargetMW = input.constraints?.targetMW;
  if (!inferredTargetMW) {
    const match = q.match(/(\d+(\.\d+)?)\s*mw\b/);
    if (match) inferredTargetMW = parseFloat(match[1]);
  }

  // Country / region
  let inferredCountries = input.constraints?.countries;
  let inferredRegion = input.constraints?.region;
  if (!inferredCountries || inferredCountries.length === 0) {
    const found: string[] = [];
    for (const [name, code] of Object.entries(COUNTRY_CODES_BY_NAME)) {
      if (q.includes(name)) found.push(code);
    }
    if (found.length > 0) {
      inferredCountries = Array.from(new Set(found));
    }
  }
  if (!inferredRegion && inferredCountries && inferredCountries.length > 0) {
    inferredRegion = REGION_BY_COUNTRY[inferredCountries[0]];
  }

  // Deadline: "by Q3", "by 2026-06", "in 2026", "by next quarter"
  let inferredDeadline = input.constraints?.deadline;
  if (!inferredDeadline) {
    const now = new Date();
    const yearMatch = q.match(/\b(20\d{2})\b/);
    const quarterMatch = q.match(/q([1-4])/);
    if (quarterMatch) {
      const qNum = parseInt(quarterMatch[1], 10);
      const year = yearMatch ? parseInt(yearMatch[1], 10) : now.getUTCFullYear();
      const month = qNum * 3;
      inferredDeadline = `${year}-${String(month).padStart(2, "0")}-01`;
    } else if (yearMatch) {
      inferredDeadline = `${yearMatch[1]}-12-31`;
    } else if (q.includes("next quarter")) {
      const target = new Date(now.getUTCFullYear(), now.getUTCMonth() + 3, 1);
      inferredDeadline = target.toISOString().slice(0, 10);
    } else if (q.includes("next year")) {
      inferredDeadline = `${now.getUTCFullYear() + 1}-12-31`;
    }
  }

  let confidence = 0.4;
  const rationaleParts: string[] = [];
  if (inferredTargetMW) { confidence += 0.2; rationaleParts.push(`extracted ${inferredTargetMW} MW`); }
  if (inferredCountries && inferredCountries.length > 0) { confidence += 0.2; rationaleParts.push(`countries ${inferredCountries.join(",")}`); }
  if (inferredDeadline) { confidence += 0.15; rationaleParts.push(`deadline ${inferredDeadline}`); }

  return {
    inferredTargetMW,
    inferredRegion,
    inferredDeadline,
    inferredCountries,
    confidence: Math.min(0.99, confidence),
    rationale: rationaleParts.length === 0 ? "no signals extracted" : rationaleParts.join(" · "),
  };
}
