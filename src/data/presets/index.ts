/**
 * Demo presets.
 *
 * Every interview walkthrough loads a URL-encoded preset. The preset ID
 * (e.g. `m1-sea-500mw`) deterministically loads the input scenario and —
 * in mock mode — replays a cached agent response from disk.
 *
 * Rule: no live typing during the interview. Every demo path is a preset.
 */

import type { DemoPreset } from "@/lib/shared/types";

export interface M1Input {
  targetMW: number;
  region: "ME" | "EU" | "APAC" | "US";
  workloadProfile: "hyperscale-training" | "sovereign-inference" | "edge";
  candidateSiteIds: string[];
}

export interface M2Input {
  rfpText?: string;
  workload: {
    shape: "training" | "inference" | "mixed";
    gpu: "H100" | "H200" | "B200" | "GB200-NVL72" | "MI300X";
    clusterMW: number;
    latencySLAms?: number;
    customerGeography?: string;
    dataGeography?: string;
  };
}

export interface M3Input {
  incidentId: string;
  startTime: string;       // ISO
  zone: string;
  telemetryPreset: string;  // key into `data/demo-telemetry/`
}

export interface M4Input {
  workloadCategory: "fintech-inference" | "health-training" | "public-sector-inference" | "general-inference";
  customerDataCountries: string[];    // ISO
  candidateFacilityIds: string[];
}

export interface M5InputPreset {
  facilityId: string;
  hourOfDay: number;
  ambientTempC: number;
  itLoadMW: number;
  aiTrainingShare: number;
  aggressiveness?: number;
}

export interface M6InputPreset {
  facilityId: string;
  workload: {
    name: string;
    gpu: "H100" | "H200" | "B200" | "GB200-NVL72" | "MI300X";
    systems: number;
    requiresDLC: boolean;
    n1Critical: boolean;
  };
  strategy?: "compact" | "balanced" | "spread";
}

export interface M7InputPreset {
  facilityId: string;
  fleetGpu: "H100" | "H200" | "B200" | "GB200-NVL72" | "MI300X";
  fleetSize: number;
  windowHours: number;
  workloadMix: "training-pretraining" | "training-finetune" | "inference-batch" | "mixed";
  stressScenario?: "none" | "thermal-throttle-row" | "nvswitch-degraded" | "ecc-spike" | "underutilization";
}

export interface M8InputPreset {
  facilityId: string;
  windowHours: number;
  scenario: "calm" | "credential-stuffing" | "privilege-escalation" | "data-exfil-egress" | "physical-after-hours" | "agent-tool-misuse";
  sensitivity: number;
}

export interface M9InputPreset {
  question: string;
  constraints?: {
    targetMW?: number;
    region?: "ME" | "EU" | "APAC" | "US" | "AFRICA";
    countries?: string[];
    deadline?: string;
    workloadShape?: "training" | "inference" | "mixed";
    requiresDLC?: boolean;
    sovereignty?: "data-resident" | "general";
    priceMaxUSDPerMWhMo?: number;
  };
}

// ---------------------------------------------------------------------------

export const PRESETS: Record<string, DemoPreset> = {
  "m1-sea-500mw": {
    id: "m1-sea-500mw",
    module: "m1",
    title: "Next 500 MW — Southeast Asia",
    description:
      "Board-level question: where should DAMAC deploy the next 500 MW of hyperscale AI training capacity in SEA? Weigh Jakarta-2 expansion vs. Johor vs. Bangkok expansion.",
    input: {
      targetMW: 500,
      region: "APAC",
      workloadProfile: "hyperscale-training",
      candidateSiteIds: ["jakarta-ext", "johor", "bangkok-ext", "batam"],
    } satisfies M1Input,
    expectedHighlights: [
      "Johor scores highest on power cost + talent; flagged on sovereignty fit",
      "Jakarta-2 extension wins on customer proximity + existing permit",
      "Bangkok has the cheapest land but limited grid headroom",
      "IC memo recommends Johor-primary + Jakarta-secondary split",
    ],
  },

  "m2-anthropic-b200-40mw": {
    id: "m2-anthropic-b200-40mw",
    module: "m2",
    title: "40 MW B200 training cluster — frontier lab customer",
    description:
      "Paste a representative RFP from a frontier lab asking for 40 MW of B200-class capacity with 24-month ramp. Match to DAMAC facilities and draft a proposal.",
    input: {
      rfpText:
        "We require 40 MW of AI training capacity (B200 SXM, 8-GPU DGX systems) with ramp-up to 100 MW over 24 months. Latency SLA <20 ms to AWS us-east-1 peering. Data residency flexible for weights; training data is non-PII scraped web. PUE target ≤1.35, renewable share ≥60%. Budget <$140/MWh all-in.",
      workload: {
        shape: "training",
        gpu: "B200",
        clusterMW: 40,
        latencySLAms: 20,
        customerGeography: "US",
        dataGeography: "US",
      },
    } satisfies M2Input,
    expectedHighlights: [
      "Virginia Loudoun (us-va-1) wins on latency + budget + renewables",
      "Texas Abilene fallback; higher PUE but cheaper power",
      "Madrid viable only if EU AI Act deemed acceptable; adds latency",
      "Proposal draft: 2-phase build — 20 MW Loudoun Q3, 20 MW Q1 next year",
    ],
  },

  "m3-zoneb-latency-0417": {
    id: "m3-zoneb-latency-0417",
    module: "m3",
    title: "Zone B latency spike — Riyadh-1, 04:17 UTC",
    description:
      "Synthetic incident: Riyadh-1 Zone B latency p99 spiked from 6.2 ms → 83.4 ms over 40 minutes. Root cause debate + 6-hour risk forecast.",
    input: {
      incidentId: "INC-2026-0417-01",
      startTime: "2026-04-17T04:17:00Z",
      zone: "Riyadh-1/Zone-B",
      telemetryPreset: "zoneb-latency-0417",
    } satisfies M3Input,
    expectedHighlights: [
      "Correlation: CRAC-3 setpoint drift + Row 12 GPU thermal throttle",
      "Debate converges on cooling-first RCA; InfraAgent dissents toward PDU",
      "6-hour risk: PDU-4 failure probability 18% (baseline 3%)",
      "Mitigation queue: rebalance cooling + preemptive rack migration",
    ],
  },

  "m4-ksa-fintech-eu-data": {
    id: "m4-ksa-fintech-eu-data",
    module: "m4",
    title: "Saudi fintech inference — EU customer data",
    description:
      "Fintech serving EU customers wants to run inference in Saudi Arabia on DAMAC's Riyadh campus. Where can the model and data actually live?",
    input: {
      workloadCategory: "fintech-inference",
      customerDataCountries: ["ES", "GR", "DE", "FR"],
      candidateFacilityIds: ["riyadh-1", "madrid-1", "athens-1", "uae-dxb-1"],
    } satisfies M4Input,
    expectedHighlights: [
      "Riyadh blocked for EU PII (SCCs alone insufficient); requires adequacy",
      "Madrid-1 cleanest path; EU AI Act transparency still required",
      "Athens-1 equivalent to Madrid; lower cost",
      "Recommendation: primary Madrid, Riyadh only for non-PII aggregated telemetry",
    ],
  },

  "m5-jakarta-2-summer-peak": {
    id: "m5-jakarta-2-summer-peak",
    module: "m5",
    title: "Jakarta-2 summer peak — closed-loop cooling",
    description:
      "Jakarta-2 at 33°C ambient, 18 MW IT load, 70% AI training racks. Optimizer pushes for setpoint relaxation; safety validator checks ASHRAE A1; narrator commits the kWh savings.",
    input: {
      facilityId: "jakarta-2",
      hourOfDay: 14,
      ambientTempC: 33,
      itLoadMW: 18,
      aiTrainingShare: 0.7,
      aggressiveness: 0.6,
    } satisfies M5InputPreset,
    expectedHighlights: [
      "Two zones at <2°C A1 headroom — optimizer holds setpoint",
      "Four zones get +1.5–2°C inlet bump and −10–15% fan reduction",
      "Projected PUE drop ~0.04, daily savings ~12% facility load",
      "Annual savings ≈ $1.4M at Jakarta wholesale pricing",
    ],
  },

  "m6-loudoun-gb200-pod": {
    id: "m6-loudoun-gb200-pod",
    module: "m6",
    title: "Loudoun GB200 NVL72 pod — capacity commit",
    description:
      "FrontierLab requests a 28-system GB200 NVL72 pod (~3 MW DLC) at us-va-1. Allocator bin-packs across racks; grid engineer checks IEEE 1547 imbalance; reliability engineer audits N-1.",
    input: {
      facilityId: "us-va-1",
      workload: {
        name: "FrontierLab GB200 Pod",
        gpu: "GB200-NVL72",
        systems: 28,
        requiresDLC: true,
        n1Critical: true,
      },
      strategy: "balanced",
    } satisfies M6InputPreset,
    expectedHighlights: [
      "All 28 systems placed (one per rack, GB200 NVL72 max-density)",
      "3-phase imbalance ~3% — within IEEE 1547 target",
      "N-1 OK with 600 kW margin",
      "Synthesizer commits ship-as-is",
    ],
  },

  "m7-tx-b200-throttle": {
    id: "m7-tx-b200-throttle",
    module: "m7",
    title: "Texas B200 fleet — thermal throttle hotspot",
    description:
      "768 B200 GPUs at us-tx-1 with a thermal-throttle hotspot on one row. Observer reports baseline; orienter ranks by throughput cost; decider issues migrate + queue plan.",
    input: {
      facilityId: "us-tx-1",
      fleetGpu: "B200",
      fleetSize: 768,
      windowHours: 24,
      workloadMix: "training-pretraining",
      stressScenario: "thermal-throttle-row",
    } satisfies M7InputPreset,
    expectedHighlights: [
      "One rack accounts for >25% of throttle events — hot row",
      "Top action: migrate hotspot rack to cooler peer; expected +6%",
      "Secondary: queue more inference jobs to absorb idle",
      "Aggregate gain target ~14%",
    ],
  },

  "m8-uae-credstuff": {
    id: "m8-uae-credstuff",
    module: "m8",
    title: "Dubai Edge — credential stuffing burst",
    description:
      "uae-dxb-1 sees a 14× failed-login burst on user:ops-engineer-1 from a new geo, followed by a successful auth. Collector → analyzer → triager run the investigation.",
    input: {
      facilityId: "uae-dxb-1",
      windowHours: 24,
      scenario: "credential-stuffing",
      sensitivity: 0.55,
    } satisfies M8InputPreset,
    expectedHighlights: [
      "Critical finding: T1110 + T1078 (successful login from new geo)",
      "Auto-remediate playbook: MFA challenge + key rotation",
      "Human approval required before egress block",
      "Dwell-time reduction ~22 min",
    ],
  },

  "m9-riyadh-2mw-q3": {
    id: "m9-riyadh-2mw-q3",
    module: "m9",
    title: "Riyadh 2 MW by Q3 — fintech inference",
    description:
      "Customer asks for 2 MW in Riyadh by Q3 2026 for fintech inference. Intent extractor pulls the constraints; capacity reasoner picks the facility; commercial drafter builds the quote.",
    input: {
      question: "Can I add 2 MW in Riyadh by Q3 2026 for fintech inference, EU data ineligible?",
      constraints: {
        targetMW: 2,
        countries: ["SA"],
        deadline: "2026-09-01",
        workloadShape: "inference",
        sovereignty: "data-resident",
      },
    } satisfies M9InputPreset,
    expectedHighlights: [
      "Riyadh-1 fits the 2 MW envelope post-commissioning ramp",
      "Total months P50 ~22 (perm 6 + build 14 + ramp 2)",
      "Headline pricing ~$1700/rack·month — 5-year ≈ $24M",
      "Liaison's note: EU PII routing routes via Madrid-1, not Riyadh",
    ],
  },
};

export function getPreset(id: string): DemoPreset | undefined {
  return PRESETS[id];
}

export function listPresetsForModule(
  module: "m1" | "m2" | "m3" | "m4" | "m5" | "m6" | "m7" | "m8" | "m9",
): DemoPreset[] {
  return Object.values(PRESETS).filter((p) => p.module === module);
}
