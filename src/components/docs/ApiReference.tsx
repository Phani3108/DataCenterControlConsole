"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { DocsLayout, Section, Para, CodeBlock, Callout } from "./DocsLayout";
import { EndpointCard } from "./EndpointCard";

const TOC = [
  { id: "overview", label: "Overview" },
  { id: "auth", label: "Authentication" },
  { id: "headers", label: "FE-credential headers" },
  { id: "agents", label: "Agent endpoints (SSE)" },
  { id: "integrations", label: "Integration tests" },
  { id: "data", label: "Data proxies" },
  { id: "health", label: "Health" },
  { id: "errors", label: "Error responses" },
];

export function ApiReference() {
  return (
    <DocsLayout
      title="API reference"
      eyebrow="Docs · API"
      intro="Every public route on the Next.js proxy and the FastAPI runtime — request body, response shape, SSE event stream, and caching behavior."
      toc={TOC}
    >
      <Section id="overview" title="Overview">
        <Para>
          The platform exposes two URL surfaces: the Next.js proxy (browser-facing) and the FastAPI
          runtime (proxy-facing). The browser only ever talks to the proxy. The proxy forwards a
          curated set of credential headers to FastAPI; everything else is stripped.
        </Para>
        <CodeBlock language="text">{`Next.js (browser-facing)
  /api/agents/[...path]                  Multi-agent SSE proxy
  /api/integrations/[id]/test            Per-integration connection test
  /api/data/{ember,iea,eia}              Data-source proxies (avoid CORS)
  /api/health                            Two-tier health check

FastAPI (server-side; never hit by browser)
  /v1/agents/site-debate                 M1 IC debate
  /v1/agents/rfp-extract                 M2 RFP extraction
  /v1/agents/proposal-draft              M2 narrative
  /v1/agents/rca, /nl-query              M3 RCA + NL Q&A
  /v1/agents/compliance-reason           M4 compliance brief
  /v1/agents/cooling-debate              M5
  /v1/agents/capacity-debate (m6)        M6
  /v1/agents/fleet-debate                M7
  /v1/agents/soc-debate                  M8
  /v1/agents/capacity-debate (m9)        M9 tenant copilot
  /v1/agents/capacity-chat               M9 single-turn follow-up
  /v1/health                             Service health`}</CodeBlock>
      </Section>

      <Section id="auth" title="Authentication">
        <Para>
          The platform is single-tenant. There is no user auth on the agent endpoints — access control
          is at the network boundary (Vercel allow-list, Railway private URL). Anthropic API keys are
          passed in <code>X-Anthropic-Key</code> headers when the user has saved one in the Settings page;
          otherwise the FastAPI server&apos;s <code>ANTHROPIC_API_KEY</code> environment variable is used.
        </Para>
        <Callout kind="warn">
          Never put an API key in a URL or query string. The proxy and server both refuse to read keys
          from anywhere except the explicit credential headers below.
        </Callout>
      </Section>

      <Section id="headers" title="FE-credential headers">
        <Para>
          Every request that goes through the agent proxy may include any of these headers. They&apos;re
          stripped from browser requests at the proxy boundary (so cookies / Auth headers don&apos;t leak)
          and only the explicit allow-list below is forwarded to FastAPI.
        </Para>
        <CodeBlock language="text">{`X-Anthropic-Key            Override ANTHROPIC_API_KEY for this request only
X-Anthropic-Opus-Model     Override the Opus model id (default: claude-opus-4-6)
X-Anthropic-Sonnet-Model   Override the Sonnet model id (default: claude-sonnet-4-6)
X-Fastapi-Url              Override FASTAPI_URL for this request (Next.js side only)
X-Mock-Agents              "true" → return canned SSE without hitting FastAPI
X-Ember-Api-Key            Forward to /api/data/ember
X-Eia-Api-Key              Forward to /api/data/eia`}</CodeBlock>
      </Section>

      <Section id="agents" title="Agent endpoints (SSE)">
        <Para>
          All agent endpoints are <code>POST</code> with <code>Content-Type: application/json</code> and respond with
          <code>Content-Type: text/event-stream</code>. They emit four event types: <code>phase</code>,
          <code>token</code>, <code>done</code>, <code>error</code> (see Developer Guide § 4).
        </Para>

        <EndpointCard
          id="agents-cooling"
          method="POST"
          path="/api/agents/cooling-debate"
          module="M5"
          summary="Multi-agent cooling-loop debate over a per-zone telemetry snapshot."
          description="The Telemetry Watcher reads the snapshot, the Cooling Optimizer pushes for savings, the Safety Validator gates ASHRAE breaches, and the Cooling Narrator (Opus) commits the kWh + dollar + CO₂e recommendation."
          body={`{
  "input": M5Input,
  "facility": DAMACFacility,
  "zones": ZoneTelemetry[],
  "baselinePUE": PUEBreakdown,
  "proposedPUE": PUEBreakdown,
  "proposals": SetpointProposal[],
  "savings": SavingsForecast,
  "preset_id": "m5-jakarta-2-summer-peak"   // optional, enables byte-identical replay
}`}
          events={[
            { event: "phase", data: '{"phase":"opening","agent":"telemetry_watcher"}' },
            { event: "token", data: '{"agent":"telemetry_watcher","delta":"Zone-D inlet at…"}' },
            { event: "phase", data: '{"phase":"synthesis","agent":"cooling_narrator"}' },
            { event: "done", data: '{"decision":"Accept the optimizer\'s plan with…","confidence":0.78,"dissents":[…],"key_drivers":[…]}' },
          ]}
          caching="Replays from src/data/agent-cache/{preset_id}-{hash}.json when preset_id is supplied."
        />

        <EndpointCard
          id="agents-capacity-m6"
          method="POST"
          path="/api/agents/capacity-debate"
          module="M6"
          summary="Power & rack allocation debate (ship / rebalance / reject)."
          description="Allocation Planner walks the panel through the bin-packer output; Grid Engineer audits IEEE 1547 imbalance and IEEE 3006.7 N-1; Reliability Engineer pushes back on SLA exposure; Allocation Synthesizer commits the decision."
          body={`{
  "input": M6Input,
  "facility": DAMACFacility,
  "totalRequestedMW": number,
  "totalAllocatedMW": number,
  "shortfallMW": number,
  "allocations": AllocationLot[],
  "phaseBalance": PhaseBalance,
  "redundancy": RedundancyReport,
  "thermal": ThermalHeadroomReport,
  "blockingFlags": string[],
  "preset_id": "m6-loudoun-gb200-pod"
}`}
          events={[
            { event: "phase", data: '{"phase":"opening","agent":"allocation_planner"}' },
            { event: "token", data: '{"agent":"grid_engineer","delta":"Imbalance is 2.7%…"}' },
            { event: "done", data: '{"decision":"Ship as-is. N-1 OK with 600 kW margin.","confidence":0.82,…}' },
          ]}
        />

        <EndpointCard
          id="agents-fleet"
          method="POST"
          path="/api/agents/fleet-debate"
          module="M7"
          summary="OODA-loop debate over a GPU-fleet snapshot — top-3 actions committed."
          description="Fleet Observer reports state; Fleet Orienter ranks issues by throughput cost; Fleet Decider picks queue/scale/migrate/drain; Action Synthesizer commits the top three with rack/GPU IDs."
          body={`{
  "input": M7Input,
  "utilization": UtilizationStats,
  "throttle": ThrottleReport,
  "errors": ErrorReport,
  "recommendations": Recommendation[],
  "blockingFlags": string[],
  "expectedThroughputGainPct": number,
  "preset_id": "m7-tx-b200-throttle"
}`}
        />

        <EndpointCard
          id="agents-soc"
          method="POST"
          path="/api/agents/soc-debate"
          module="M8"
          summary="SOC investigation pipeline — auto / human-escalate / suppress."
          description="Collector reports the events; Analyzer maps to MITRE ATT&CK; Triager picks auto-remediate / page-human / suppress; SOC Lead commits with cite-locked rule basis."
          body={`{
  "input": M8Input,
  "facility": DAMACFacility,
  "events": SOCEvent[],            // capped to first 200
  "baselines": BaselineProfile[],
  "findings": AnomalyFinding[],
  "mitre": MitreMapping[],
  "playbooks": InvestigationPlaybook[],
  "triageBucket": { "auto": number, "human": number, "suppressed": number },
  "blockingFlags": string[],
  "preset_id": "m8-uae-credstuff"
}`}
        />

        <EndpointCard
          id="agents-capacity-m9"
          method="POST"
          path="/api/agents/capacity-debate"
          module="M9"
          summary="Tenant capacity Q&A — yes / no / conditional answer with pricing."
          description="Intent Extractor refines the customer ask; Capacity Reasoner picks facilities; Commercial Drafter prices the contract; Tenant Liaison commits the customer-facing answer. Same path as M6 — distinguished by request shape (top-level &apos;answer&apos; key vs M6&apos;s &apos;allocations&apos; key)."
          body={`{
  "answer": CapacityAnswer,        // full M9 deterministic output
  "preset_id": "m9-riyadh-2mw-q3"
}`}
        />

        <EndpointCard
          id="agents-capacity-chat"
          method="POST"
          path="/api/agents/capacity-chat"
          module="M9"
          summary="Single-turn follow-up against the tenant capacity packet."
          description="Used by the Settings page Test Run panel and the M9 Follow-up tab. Streams a single-agent (Tenant Liaison) response grounded on the prior answer."
          body={`{
  "question": string,
  "answer": CapacityAnswer
}`}
          events={[
            { event: "phase", data: '{"phase":"answering","agent":"tenant_liaison"}' },
            { event: "token", data: '{"agent":"tenant_liaison","delta":"Yes — Riyadh-1…"}' },
            { event: "done", data: '{"ok":true}' },
          ]}
        />

        <Para>
          Other agent endpoints follow the same pattern: <code>/api/agents/site-debate</code>,
          <code>/api/agents/rfp-extract</code>, <code>/api/agents/proposal-draft</code>,
          <code>/api/agents/rca</code>, <code>/api/agents/nl-query</code>,
          <code>/api/agents/compliance-reason</code>. Body shapes mirror the corresponding
          <code>src/lib/m{`{N}`}/types.ts</code> output type.
        </Para>
      </Section>

      <Section id="integrations" title="Integration tests">
        <EndpointCard
          id="integrations-test"
          method="POST"
          path="/api/integrations/[id]/test"
          summary="Test connection for a single integration."
          description="Runs the smallest possible round-trip (e.g. Anthropic messages.create with max_tokens=1, FastAPI /v1/health, TCP probe for Postgres/Redis, Slack webhook ping). Body values are NEVER persisted server-side."
          body={`POST /api/integrations/anthropic/test
{
  "values": {
    "apiKey": "sk-ant-...",
    "opusModel": "claude-opus-4-6",
    "sonnetModel": "claude-sonnet-4-6"
  }
}`}
          response={`{
  "ok": true,
  "message": "Authenticated. Round-trip 423 ms on claude-opus-4-6.",
  "latencyMs": 423,
  "detail": { "model": "claude-opus-4-6", "inputTokens": 1 },
  "timestamp": "2026-05-02T17:23:45.812Z"
}`}
          notes="id ∈ { anthropic | fastapi | ember | eia | postgres | redis | object-store | smtp | slack }. 404 if the id is unknown."
        />
      </Section>

      <Section id="data" title="Data proxies">
        <Para>
          The Next.js side proxies Ember, IEA, and EIA so the browser doesn&apos;t hit those origins
          directly (CORS + key hiding). Routes:
        </Para>
        <CodeBlock language="text">{`GET /api/data/ember?country=GB&start_year=2023
GET /api/data/iea?indicator=CapacityFactor&region=APAC
GET /api/data/eia?series=ELEC.PRICE.US-IND.M

Each falls back to a bundled snapshot in src/data/snapshots/ if the
upstream is unavailable or no API key is configured.`}</CodeBlock>
      </Section>

      <Section id="health" title="Health">
        <EndpointCard
          id="health-next"
          method="GET"
          path="/api/health"
          summary="Two-tier health check."
          description="Next.js side. Returns this server's status plus a FastAPI ping (fed via $FASTAPI_URL or X-Fastapi-Url header)."
          response={`{
  "status": "ok",
  "service": "dc-control-tower-web",
  "version": "1.0.0",
  "agents": {
    "url": "http://localhost:8000",
    "status": "ok",
    "service": "dc-control-tower",
    "version": "0.1.0",
    "latencyMs": 32
  }
}`}
        />

        <EndpointCard
          id="health-fastapi"
          method="GET"
          path="/v1/health"
          summary="FastAPI service health (server-side only)."
          response={`{ "status": "ok", "service": "dc-control-tower", "version": "0.1.0" }`}
        />
      </Section>

      <Section id="errors" title="Error responses">
        <Para>
          Errors propagate to the browser as either an SSE <code>error</code> event (during a stream) or a
          standard JSON 4xx/5xx response (on connection failure). The frontend logs every error to a
          per-browser ring buffer visible at <code>/settings → Error console</code>.
        </Para>
        <CodeBlock language="text">{`// Stream error (SSE):
event: error
data: {"message": "Anthropic responded 401: invalid x-api-key"}

// Proxy unavailable (JSON):
HTTP/1.1 502 Bad Gateway
{
  "error": "agent_proxy_unavailable",
  "detail": "fetch failed",
  "hint": "Check FASTAPI_URL env var or set MOCK_AGENTS=true for offline dev."
}

// Integration test failure (JSON, HTTP 200 with ok=false):
{
  "ok": false,
  "message": "TCP timeout to db.example.com:5432",
  "timestamp": "..."
}`}</CodeBlock>
      </Section>

      <Box sx={{ mt: 6, pt: 4, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <Typography variant="caption" color="text.secondary">
          Need the architecture context behind these endpoints? Read the{" "}
          <Box component="a" href="/docs/developer" sx={{ color: "primary.light", textDecoration: "none" }}>
            Developer guide
          </Box>
          .
        </Typography>
      </Box>
    </DocsLayout>
  );
}
