import Box from "@mui/material/Box";
import { Hero } from "@/components/home/Hero";
import { StatsBand } from "@/components/home/StatsBand";
import { ModuleSection } from "@/components/home/ModuleSection";
import { TierDivider } from "@/components/home/TierDivider";
import {
  M1Illustration,
  M2Illustration,
  M3Illustration,
  M4Illustration,
  M5Illustration,
  M6Illustration,
  M7Illustration,
  M8Illustration,
  M9Illustration,
} from "@/components/home/ModuleIllustrations";
import { DemoStepper } from "@/components/home/DemoStepper";
import { Footer } from "@/components/home/Footer";

/**
 * DC Control Tower — home.
 *
 * Modules are grouped into four value tiers, ordered by direct revenue
 * and margin impact:
 *
 *   01 · Win the deal     — M2, M9, M6  (revenue closers across the GTM funnel)
 *   02 · Hold the margin  — M5, M7      (OpEx + tenant utilization)
 *   03 · Earn the right   — M4, M8, M3  (compliance, security, uptime)
 *   04 · Place the bet    — M1          (long-cycle capex)
 */
export default function HomePage() {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Hero />
      <StatsBand />

      {/* ─── Tier 01 · Revenue closers ─────────────────────────── */}
      <TierDivider
        id="tier-revenue"
        number="01"
        eyebrow="Revenue · close the deal"
        title="Turn every customer touch into committed capacity."
        summary="Three modules cover the full pre-sales-to-commit funnel: answer inbound questions in 30 minutes, write the proposal in under a minute, and pin the workload to the right racks before legal opens redlines."
      />

      <ModuleSection
        id="m2"
        index={1}
        eyebrow="M2 · CAPACITY MATCHER"
        title="Win the RFP before competitors finish reading it."
        description="Sonnet extracts the brief; deterministic engines rank DAMAC facilities and price the contract; Opus drafts a customer-ready narrative. RFP → proposal in under sixty seconds."
        bullets={[
          "Six-layer cost model: GPU capex · utilities · rack OpEx · staff · network · real estate",
          "Per-metro rack pricing from CBRE H2 2025 — defensible, not heuristic",
          "Side-by-side benchmarks vs Equinix · Digital Realty · NTT · AWS · Oracle",
        ]}
        href="/m2-capacity-matcher"
        presetHref="/m2-capacity-matcher?preset=m2-anthropic-b200-40mw"
        presetLabel="Demo · 40 MW B200 RFP"
        illustration={<M2Illustration />}
      />

      <ModuleSection
        id="m9"
        index={2}
        eyebrow="M9 · TENANT CAPACITY COPILOT"
        title='"Can I scale 2 MW in Riyadh by Q3?" — answered in 30 minutes.'
        description="Cox Automotive cycle compressed: customer question → MW availability + permit timeline + 5-year contract economics. The 8–48 hour pre-sales loop, gone."
        bullets={[
          "Intent extraction quotes the customer back to themselves: MW, region, deadline, sovereignty",
          "Facility fit ranks by available MW + months-to-ready + constraints",
          "Single-turn follow-up chat keeps the customer iterating live",
        ]}
        href="/m9-tenant"
        presetHref="/m9-tenant?preset=m9-riyadh-2mw-q3"
        presetLabel="Demo · Riyadh 2 MW by Q3"
        illustration={<M9Illustration />}
        reverse
      />

      <ModuleSection
        id="m6"
        index={3}
        eyebrow="M6 · POWER & RACK CAPACITY ALLOCATOR"
        title="Commit the deal — N-1 redundancy proven, phase balance held."
        description="Bin-packs the workload across the rack inventory, validates IEEE 1547 imbalance, IEEE 3006.7 N-1 feeder redundancy, and ASHRAE 90.4 thermal envelope. Three engineers debate ship / rebalance / refuse — in minutes, not weeks."
        bullets={[
          "Greenfield → live-tenant capacity in minutes — every constraint a hard test",
          "Compact · balanced · spread allocation strategies, all deterministic",
          "DLC + N+1 critical workloads enforced as gates, not preferences",
        ]}
        href="/m6-capacity"
        presetHref="/m6-capacity?preset=m6-loudoun-gb200-pod"
        presetLabel="Demo · Loudoun GB200 pod"
        illustration={<M6Illustration />}
      />

      {/* ─── Tier 02 · Margin levers ───────────────────────────── */}
      <TierDivider
        id="tier-margin"
        number="02"
        eyebrow="Margin · hold the spread"
        title="Turn capacity into margin — OpEx down, utilization up."
        summary="Cooling is the single largest non-IT line on a data-center P&L; GPU under-utilization is the single largest leak in tenant economics. Two modules attack both — closed-loop, instrumented, defensible."
      />

      <ModuleSection
        id="m5"
        index={4}
        eyebrow="M5 · COOLING & PUE CO-PILOT"
        title="Cut up to 12% of facility OpEx. Cooling alone."
        description="Per-zone telemetry runs through ASHRAE TC9.9 envelope checks and a setpoint optimizer. A three-agent debate (Telemetry · Optimizer · Safety) decides how aggressively to relax setpoints; the Cooling Narrator commits the kWh, dollar, and CO₂e savings."
        bullets={[
          "DeepMind precedent: 40% cooling-energy reduction at hyperscale",
          "Every proposal quantified in kWh/day · $/year · tonnes CO₂e avoided",
          "ASHRAE A1 (18–27°C) gates aggressive moves; safety validator owns the brake",
        ]}
        href="/m5-cooling"
        presetHref="/m5-cooling?preset=m5-jakarta-2-summer-peak"
        presetLabel="Demo · Jakarta-2 summer peak"
        illustration={<M5Illustration />}
        reverse
      />

      <ModuleSection
        id="m7"
        index={5}
        eyebrow="M7 · GPU FLEET OBSERVABILITY"
        title="Recover up to 14% throughput. Same fleet, better orchestration."
        description="DCGM-style telemetry → utilization stats + throttle hotspots + NVLink errors + uncorrected ECC. NVIDIA OODA loop ranks queue / scale / migrate / drain; the Action Synthesizer commits the top three with rack-level identifiers."
        bullets={[
          "Per-rack heatmap: healthy · underutilized · throttled · degraded · failing",
          "Every recommendation quotes expected throughput gain in percent",
          "MIG rebalance for inference, auto-drain on uncorrected ECC",
        ]}
        href="/m7-fleet"
        presetHref="/m7-fleet?preset=m7-tx-b200-throttle"
        presetLabel="Demo · TX B200 throttle hotspot"
        illustration={<M7Illustration />}
      />

      {/* ─── Tier 03 · Earn the right to bid ───────────────────── */}
      <TierDivider
        id="tier-trust"
        number="03"
        eyebrow="Trust · earn the right to bid"
        title="Pass compliance, security, and SLA review on the first try."
        summary="Regulated tenants don't sign with vendors who can't cite the rule basis. Three modules close that loop: jurisdictional fit, threat-hunt evidence, and incident-response that hits its MTTR commitment."
      />

      <ModuleSection
        id="m4"
        index={6}
        eyebrow="M4 · SOVEREIGNTY GRID"
        title="Pass compliance review on the first try."
        description="Nine jurisdictions, article-level rule citations, deterministic blocked / gated / clear classifier. Opus narrates the routing memo citing only stable rule IDs — no URL hallucination, no fabricated case law."
        bullets={[
          "PDPL · SDAIA · EU AI Act · GDPR · UU PDP · KVKK · PDPA · CDPA · CCPA",
          "Workload-specific classifier: fintech, health, public-sector, general inference",
          "Facility routing ranked by verdict + fit, with full rule citations",
        ]}
        href="/m4-sovereignty"
        presetHref="/m4-sovereignty?preset=m4-ksa-fintech-eu-data"
        presetLabel="Demo · KSA fintech + EU data"
        illustration={<M4Illustration />}
        reverse
      />

      <ModuleSection
        id="m8"
        index={7}
        eyebrow="M8 · SOC & THREAT HUNTING"
        title="Triage every signal in the time it takes to read this sentence."
        description="Behavioral baselines + anomaly classifier + MITRE ATT&CK mapping + D3FEND countermeasure + per-finding playbook. A four-agent investigation auto-remediates, escalates to human, or suppresses — every step cite-locked to MITRE."
        bullets={[
          "Detectors: cred-stuffing · priv-escalation · exfil egress · after-hours · agent tool misuse",
          "Steps tagged human-approval where NIST SP 800-207 zero-trust demands it",
          "Dwell-time reduction quantified per finding, not promised in slides",
        ]}
        href="/m8-soc"
        presetHref="/m8-soc?preset=m8-uae-credstuff"
        presetLabel="Demo · Dubai credential-stuffing burst"
        illustration={<M8Illustration />}
      />

      <ModuleSection
        id="m3"
        index={8}
        eyebrow="M3 · OPS CONTROL TOWER"
        title="Cut MTTR. Forecast the next six hours."
        description="Synthetic DC telemetry streams power, cooling, latency, and PDU load. Three Sonnet agents debate root cause; Opus synthesizes the mitigation memo. Natural-language ops queries grounded on the live JSON snapshot."
        bullets={[
          "Z-score anomaly detection over a rolling baseline",
          "Failure-probability forecast per component, six-hour horizon",
          "Simulation: +30% load · cooling drop · network brownout — what-if without paging",
        ]}
        href="/m3-ops-tower"
        presetHref="/m3-ops-tower?preset=m3-zoneb-latency-0417"
        presetLabel="Demo · Zone B latency spike"
        illustration={<M3Illustration />}
        reverse
      />

      {/* ─── Tier 04 · Strategic capex ─────────────────────────── */}
      <TierDivider
        id="tier-capex"
        number="04"
        eyebrow="Capex · place the bet"
        title="Turn the next $1B capex decision into a defensible IC memo."
        summary="One module sits upstream of every other lever — site selection. The wrong city erases years of margin work; the right city compounds it."
      />

      <ModuleSection
        id="m1"
        index={9}
        eyebrow="M1 · SITE INTELLIGENCE"
        title="Deploy the next 500 MW — with a defensible IC memo."
        description="Ten weighted engines score candidate sites across power, cooling, sovereignty, climate, latency, talent, incentives, and finance risk. Four analysts debate; the IC Synthesizer commits the recommendation. Markdown + PDF export."
        bullets={[
          "$50M – $5B capex decisions — defended by NERC/FERC, IEA WEO, EIU + WGI + V-Dem",
          "N-1 grid contingency from real firm capacity, never heuristics",
          "Workload-aware weights: hyperscale-training · sovereign-inference · edge",
        ]}
        href="/m1-site-intelligence"
        presetHref="/m1-site-intelligence?preset=m1-sea-500mw"
        presetLabel="Demo · SEA 500 MW deployment"
        illustration={<M1Illustration />}
      />

      <DemoStepper />
      <Footer />
    </Box>
  );
}
