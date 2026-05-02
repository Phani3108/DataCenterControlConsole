import damacFacilitiesJson from "@/data/damac-facilities.json";
import type { DAMACFacility } from "@/lib/shared/types";
import type { M8Input, M8Output } from "../types";
import { synthesizeEvents } from "../synth/events";
import { buildBaselines } from "./baseline";
import { classifyAnomalies } from "./anomalyClassifier";
import { mapFindingsToMitre } from "./mitreMapper";
import { buildPlaybooks } from "./playbookGenerator";

function loadFacilities(): DAMACFacility[] {
  return (damacFacilitiesJson as unknown as { facilities: DAMACFacility[] }).facilities;
}

export function runSocAnalysis(input: M8Input): M8Output {
  const facility = loadFacilities().find((f) => f.id === input.facilityId);
  if (!facility) throw new Error(`Unknown facility "${input.facilityId}".`);

  const events = synthesizeEvents(input);
  const baselines = buildBaselines(events, input.windowHours);
  const findings = classifyAnomalies(events, baselines, input);
  const mitre = mapFindingsToMitre(findings);
  const playbooks = buildPlaybooks(findings, mitre);

  // Triage bucket: severity → bucket. Critical/high → human; medium → auto;
  // low/info → suppressed unless sensitivity pushes them up.
  const triageBucket = { auto: 0, human: 0, suppressed: 0 };
  for (const f of findings) {
    if (f.severity === "critical" || f.severity === "high") triageBucket.human += 1;
    else if (f.severity === "medium") triageBucket.auto += 1;
    else if (input.sensitivity > 0.6) triageBucket.auto += 1;
    else triageBucket.suppressed += 1;
  }

  const blockingFlags: string[] = [];
  if (findings.some((f) => f.severity === "critical")) blockingFlags.push("critical-finding");
  if (findings.length === 0 && input.scenario !== "calm") blockingFlags.push("classifier-misfire");
  if (events.length < 50) blockingFlags.push("low-telemetry-volume");

  return {
    input,
    facility,
    events,
    baselines,
    findings,
    mitre,
    playbooks,
    triageBucket,
    blockingFlags,
    generatedAt: new Date().toISOString(),
    cite_ids: [
      "mitre-attack-v15",
      "mitre-d3fend-v0-15",
      "nist-csf-2-0",
      "nist-sp-800-207-zero-trust",
      "aws-guardduty-arch-2024",
      "verizon-dbir-2024",
      "ms-ai-soc-research-2024",
    ],
  };
}

export { buildBaselines, classifyAnomalies, mapFindingsToMitre, buildPlaybooks };
