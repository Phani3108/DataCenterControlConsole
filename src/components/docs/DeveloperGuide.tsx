"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { DocsLayout, Section, Para, CodeBlock, Callout } from "./DocsLayout";

const TOC = [
  { id: "stack", label: "1. Stack at a glance" },
  { id: "layout", label: "2. Repository layout" },
  { id: "two-tier", label: "3. Two-tier architecture" },
  { id: "sse", label: "4. SSE event protocol" },
  { id: "engines", label: "5. Pure-TS engines" },
  { id: "agents", label: "6. Multi-agent runtime" },
  { id: "citations", label: "7. Citation system" },
  { id: "presets", label: "8. Demo presets + cache" },
  { id: "creds", label: "9. Credential resolution" },
  { id: "extending", label: "10. Adding a new module" },
  { id: "tests", label: "11. Testing" },
  { id: "deploy", label: "12. Deployment" },
];

export function DeveloperGuide() {
  return (
    <DocsLayout
      title="Developer guide"
      eyebrow="Docs · Engineering"
      intro="Everything you need to extend the platform — architecture, conventions, and the playbook for adding a new agent module from scratch."
      toc={TOC}
    >
      <Section id="stack" title="1. Stack at a glance">
        <Para>
          DC Control Tower is a two-tier app. The frontend is <code>Next.js 16</code> (App Router, Turbopack)
          with React 19, TypeScript strict, and Material-UI 7. The backend is <code>FastAPI</code> on Python 3.12,
          using <code>anthropic</code> + <code>sse-starlette</code> to stream multi-agent debates back to the
          browser as Server-Sent Events.
        </Para>
        <Para>
          The Anthropic API key never leaves the server — every browser-side call goes through the
          Next.js proxy at <code>/api/agents/[...path]</code>, which forwards to FastAPI over the network.
          Both tiers are deployed independently (Vercel + Railway) with a single shared <code>CORS</code> allow-list.
        </Para>
      </Section>

      <Section id="layout" title="2. Repository layout">
        <CodeBlock language="text">{`src/
  app/                      Next.js App Router
    page.tsx                Home — value-tiered module showcase
    m{1..9}-*/page.tsx      Per-module pages (Suspense → SimulatorShell)
    settings/page.tsx       Integration credentials manager
    docs/{developer,api}    These pages
    api/agents/[...path]/   SSE proxy to FastAPI
    api/integrations/[id]/  Per-integration test endpoints
  components/
    home/                   Hero, StatsBand, ModuleSection, TierDivider
    m{1..9}/                Module-specific UI (Shell + InputPanel + DebateStream + ...)
    settings/               IntegrationCard, StatusBadge, TestRunPanel, ErrorConsole
    docs/                   DocsLayout + DeveloperGuide + ApiReference
  lib/
    shared/                 agent-client, citations, jurisdictions, types
    m{1..9}/                types + engines/* + synth/* per module
    integrations/           registry, storage, hooks
  data/
    citations/citations.json     Single source of truth for cite_ids
    snapshots/                   Offline fallbacks (Ember, IEA, EIA)
    presets/index.ts             Demo scenario hashes
    agent-cache/                 Cached SSE streams per preset
fastapi/
  main.py                  FastAPI entry, CORS, X-Anthropic-* middleware
  cache.py                 Disk cache (sha256-keyed) for preset replays
  agents/
    runtime.py             Agent / debate / extract primitives
    m{1..9}_*.py           Per-module routers
    roles/m{1..9}_*.yaml   Editable role prompts (no redeploy needed)
scripts/gen-cite-ids.ts    CI validator: every cite_id in data must be registered
vitest.config.ts           Path alias + node env for engine tests
`}</CodeBlock>
      </Section>

      <Section id="two-tier" title="3. Two-tier architecture">
        <Para>
          The boundary is hard: anything that consumes the Anthropic API lives in <code>fastapi/</code>;
          anything that consumes deterministic engine output lives in <code>src/lib/m*/</code>. The
          frontend never imports Python and never calls Anthropic directly.
        </Para>
        <CodeBlock language="text">{`Browser
   │
   │  POST /api/agents/<endpoint>          (SSE)
   ▼
Next.js (Vercel) — proxy + mock mode
   │  + forwards FE-stored creds via X-Anthropic-Key etc.
   │  + strips cookies, browser headers
   │
   ▼  POST /v1/agents/<endpoint>           (SSE)
FastAPI (Railway)
   │  middleware sets ContextVars from headers
   │
   ├─► runtime.py — Agent / debate / extract
   │       Anthropic SDK (Opus, Sonnet)
   │
   └─► cache.py — sha256(preset+input) → byte-identical replay
`}</CodeBlock>
        <Para>
          When <code>MOCK_AGENTS=true</code> is set on the Next.js side (or
          <code>X-Mock-Agents: true</code> header from the Settings page), the proxy short-circuits to canned
          SSE frames. Useful for offline development, demos, and CI.
        </Para>
      </Section>

      <Section id="sse" title="4. SSE event protocol">
        <Para>
          Every multi-agent endpoint streams the same four event types so a single client
          (<code>callAgent()</code> in <code>src/lib/shared/agent-client.ts</code>) handles all of them.
        </Para>
        <CodeBlock language="text">{`event: phase
data: {"phase":"opening","agent":"power_analyst"}

event: token
data: {"agent":"power_analyst","delta":"Firm capacity at this site is 3.2 GW…"}

event: token
data: {"agent":"power_analyst","delta":" with N-1 reserve margin of 8%."}

event: phase
data: {"phase":"synthesis","agent":"ic_synthesizer"}

event: token
data: {"agent":"ic_synthesizer","delta":"{\\"decision\\": …"}

event: done
data: {"decision":"…","confidence":0.78,"dissents":[…],"key_drivers":[…]}
`}</CodeBlock>
        <Callout kind="tip">
          The synthesizer always emits a JSON object. The keys are convention, not enforced by code:
          <code>decision</code>, <code>confidence</code>, <code>dissents</code>, <code>key_drivers</code>.
          Every <code>*DebateStream.tsx</code> component types <code>SynthesisResult</code> against this contract.
        </Callout>
      </Section>

      <Section id="engines" title="5. Pure-TS engines">
        <Para>
          Every module&apos;s heavy math lives in TypeScript, not in a prompt. This makes it
          unit-testable, replayable, and inspectable in the browser before any Claude call.
          A module typically has 3–10 engines and one runner.
        </Para>
        <CodeBlock language="ts">{`// src/lib/m{N}/engines/index.ts
export function runX(input: MNInput): MNOutput {
  const facility = loadFacilities().find(f => f.id === input.facilityId);
  if (!facility) throw new Error("Unknown facility " + input.facilityId);

  const a = engineA(facility, input);
  const b = engineB(a, input);
  const c = engineC(a, b);

  return {
    input, facility, a, b, c,
    blockingFlags: [...],
    cite_ids: ["ashrae-tc99-thermal-2021", ...],
    generatedAt: new Date().toISOString(),
  };
}`}</CodeBlock>
        <Para>
          <strong>Determinism is contractual.</strong> Identical input must produce identical output.
          The synth modules in <code>src/lib/m{`{5,6,7,8}`}/synth/</code> use a small FNV-1a-seeded PRNG so
          telemetry doesn&apos;t change between renders.
        </Para>
      </Section>

      <Section id="agents" title="6. Multi-agent runtime">
        <Para>
          <code>fastapi/agents/runtime.py</code> exposes three primitives.
        </Para>
        <CodeBlock language="python">{`Agent(role, model, system_prompt)
  Named persona. model is "opus" or "sonnet" — resolved against env (or
  per-request override headers) at runtime.

debate(agents, question, synthesizer, rounds=1) -> AsyncIterator[frame]
  Round-robin debate. Each agent speaks once per round; the synthesizer
  (always Opus) renders the final JSON decision.

extract(agent, schema, user_input) -> Pydantic model
  One-shot structured extraction with Sonnet. Validates against the
  Pydantic schema; raises ValidationError on a bad model output.`}</CodeBlock>
        <Para>
          Personas are defined in <code>fastapi/agents/roles/m{`{N}`}_*.yaml</code> and loaded at startup.
          Editing a YAML file changes agent behavior on the next FastAPI restart — no Python redeploy needed.
        </Para>
      </Section>

      <Section id="citations" title="7. Citation system">
        <Para>
          Every numeric or factual claim ships with a <code>cite_ids: string[]</code> field that resolves
          against <code>src/data/citations/citations.json</code>. Engines emit them; agents are told to
          cite by id, never by URL. The build-time validator
          <code>scripts/gen-cite-ids.ts</code> walks every JSON file in <code>src/data/</code> and fails
          CI if any unknown id appears.
        </Para>
        <CodeBlock language="ts">{`// In an engine output:
return {
  engineId: "powerAvailability",
  score: 78,
  factors: { firmCapacityMW: 3200, n1ContingencyMW: 256, … },
  rationale: "Firm 3200 MW, N-1 reserve 8%, queue 14 mo — covers 92% of ask.",
  cite_ids: ["ferc-n-1-standard", "uptime-aos-2024", "ember-electricity-2025"],
};`}</CodeBlock>
        <Callout kind="warn">
          A new data source needs an entry in <code>citations.json</code> <em>before</em> the cite_id
          can be referenced anywhere — otherwise the build fails. Order: register first, cite second.
        </Callout>
      </Section>

      <Section id="presets" title="8. Demo presets + replay cache">
        <Para>
          <code>src/data/presets/index.ts</code> defines URL-encoded demo scenarios (e.g.
          <code>m5-jakarta-2-summer-peak</code>). Loading a module page with
          <code>?preset=&lt;id&gt;</code> deterministically populates the input.
        </Para>
        <Para>
          On the FastAPI side, <code>cache.py</code> hashes <code>(preset_id, request_body)</code> with SHA-256
          and writes successful SSE frame sequences to <code>src/data/agent-cache/</code>. Subsequent runs
          replay byte-identical streams — useful for interview demos that can&apos;t risk Anthropic latency
          or rate-limits.
        </Para>
      </Section>

      <Section id="creds" title="9. Credential resolution">
        <Para>
          The platform reads credentials in this priority order:
        </Para>
        <CodeBlock language="text">{`1. FE-stored values (browser localStorage)  ← Settings page
        ↓ forwarded as X-* headers per request
2. Backend .env file                         ← .env.local / .env / Railway env
        ↓ read at startup
3. Hardcoded defaults                        ← e.g. http://localhost:8000`}</CodeBlock>
        <Para>
          The Next.js proxy strips every header except the explicit FE-credential allow-list before
          forwarding to FastAPI. A FastAPI middleware then pushes <code>X-Anthropic-Key</code>,
          <code>X-Anthropic-Opus-Model</code>, and <code>X-Anthropic-Sonnet-Model</code> into ContextVars,
          which <code>runtime.client()</code> and <code>resolve_model()</code> read on every Anthropic call.
          ContextVars reset in the request&apos;s <code>finally</code> block — never leak across requests.
        </Para>
      </Section>

      <Section id="extending" title="10. Adding a new module">
        <Para>The full M-N module shape, in order:</Para>
        <CodeBlock language="text">{`1. src/lib/mN/types.ts                Shape: MNInput, MNOutput, sub-types
2. src/lib/mN/synth/*.ts              (Optional) deterministic synth telemetry
3. src/lib/mN/engines/*.ts            Pure functions, return EngineResult
4. src/lib/mN/engines/index.ts        runX(input): MNOutput  + re-exports
5. src/lib/mN/__tests__/engines.test.ts  Vitest cover every engine
6. src/data/citations/citations.json  Add any new cite_ids
7. fastapi/agents/roles/mN_*.yaml     Persona prompts (one per agent)
8. fastapi/agents/mN_*.py             Router with /<endpoint> POST → SSE
9. fastapi/agents/__init__.py         Register the new router
10. src/app/mN-slug/page.tsx          Suspense → SimulatorShell
11. src/components/mN/SimulatorShell.tsx   Tabs + side panels
12. src/components/mN/InputPanel.tsx       Form for MNInput
13. src/components/mN/<DebateStream>.tsx   SSE consumer + UI
14. src/components/mN/<Result>.tsx         Charts/tables
15. src/data/presets/index.ts         Add 1–N demo presets
16. src/components/home/ModuleIllustrations.tsx  Add MN illustration
17. src/app/page.tsx                  Add ModuleSection in the right tier
18. Run: tsc / vitest / cite-id validator / dev server smoke`}</CodeBlock>
        <Callout kind="tip">
          Mirror M5 (cooling) for sensor-style modules and M9 (tenant) for NL-Q&amp;A modules.
          Both ship an end-to-end pattern that&apos;s well-typed and well-tested.
        </Callout>
      </Section>

      <Section id="tests" title="11. Testing">
        <Para>Three layers:</Para>
        <CodeBlock language="bash">{`# 1. TypeScript correctness
npm run typecheck

# 2. Engine behavior (deterministic, fast)
npm run test                # 88+ tests across all modules

# 3. Citation integrity (CI gate)
npx tsx scripts/gen-cite-ids.ts

# 4. End-to-end smoke (manual, browser)
npm run dev                 # Next.js
uvicorn main:app --reload   # FastAPI, in fastapi/`}</CodeBlock>
      </Section>

      <Section id="deploy" title="12. Deployment">
        <Para>
          Two services, deployed independently:
        </Para>
        <CodeBlock language="text">{`Vercel (Next.js)
  Root: repo root
  Install: npm install --legacy-peer-deps  (react-simple-maps@3 + React 19)
  Build:   next build
  Region:  fra1 (configurable)
  Env:     ANTHROPIC_API_KEY (optional, FE can override),
           FASTAPI_URL, NEXT_PUBLIC_APP_URL,
           MOCK_AGENTS=false, EMBER_API_KEY?, EIA_API_KEY?

Railway (FastAPI)
  Root: fastapi/
  Start: uvicorn main:app --host 0.0.0.0 --port $PORT
  Env:   ANTHROPIC_API_KEY, ANTHROPIC_OPUS_MODEL?,
         ANTHROPIC_SONNET_MODEL?, NEXT_PUBLIC_APP_URL (CORS),
         CACHE_DIR (preset cache mount)
  Health: GET /v1/health → {"status":"ok",...}`}</CodeBlock>
        <Para>
          See <code>DEPLOY.md</code> at the repo root for the full step-by-step including
          Cloudflare R2 / S3 setup for the agent-cache mount and the Railway cold-start ping.
        </Para>
      </Section>

      <Box sx={{ mt: 6, pt: 4, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
        <Typography variant="caption" color="text.secondary">
          Want endpoint-by-endpoint detail? Read the{" "}
          <Box component="a" href="/docs/api" sx={{ color: "primary.light", textDecoration: "none" }}>
            API reference
          </Box>
          .
        </Typography>
      </Box>
    </DocsLayout>
  );
}
